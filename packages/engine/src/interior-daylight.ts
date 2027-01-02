/** Resolve the same window and sun directions before the direct-light loop
 * and during the material response. Only sunlight is filtered by foliage. */
export const daylightProbe = /* glsl */ `
  float day = 0.;
  float cabaneSunFilter = 1.;
  float indoor = 0.;
  float flux = 0.;
  vec3 direction = vec3(0.);
  vec3 windowSun = vec3(0.);
  float garden = 0.;
  float outdoorLight = 0.;
  vec3 canopy = vec3(.24);
  #if NUM_DIR_LIGHTS > 0
    day = clamp(directionalLights[0].color.r / 2.8, 0., 1.);
    vec3 cell = (roomPos.xzy + roomNormal.xzy*.055 - cabaneLower) * cabaneScale;
    if (cabaneWalk && day > 0. && all(lessThan(abs(cell.xy-.5),vec2(.5))) && cell.z>0. && cell.z<1.08) {
      vec4 field = texture(cabaneField,clamp(cell,0.,1.));
      indoor = smoothstep(.01,.062,field.a)*smoothstep(0.,.04,cell.z)*(1.-smoothstep(.95,1.08,cell.z));
      flux = max(0.,(field.a*255.-16.)/239.);
      direction = (field.rgb*255.-128.)/126.;
      windowSun = directionalLights[0].direction * mat3(viewMatrix);
      // A low sun sees the treeline. A high sun or an upper apartment sees
      // open sky. The pattern is stationary in world space as the eye moves.
      garden = indoor * cabaneCanopyWeight * (1.-smoothstep(.48,.89,windowSun.y)) * day;
      if (garden > 0. && flux > .001) {
        vec2 lateral = normalize(vec2(-windowSun.z,windowSun.x));
        // Project perpendicular to the sun. The same shaft crosses a table
        // and the floor at different points without sliding as the eye moves.
        vec2 projection = vec2(dot(roomPos.xz,lateral),
          (roomPos.y-windowSun.y*dot(roomPos,windowSun))/length(windowSun.xz));
        canopy = texture2D(cabaneCanopy, projection * vec2(.237,.317)).rgb;
        float beam = mix(canopy.g,canopy.r,.9);
        cabaneSunFilter = mix(1.,.13 + 1.72*beam, garden*smoothstep(0.,.12,flux));
      }
    }
    // Two soft changes in slope separate the planes of the house in
    // sunlight. Bend only the sun response, preserving texture gradients,
    // the continuous penumbra on a flat wall and light from the fixtures.
    outdoorLight = (1.-indoor)*cabaneCanopyWeight*day;
    if (outdoorLight>0.) {
      float cosine = clamp(dot(normal,directionalLights[0].direction),0.,1.);
      float planes = .28*smoothstep(.12,.34,cosine)
                   + .46*smoothstep(.46,.69,cosine)
                   + .26*smoothstep(.78,1.,cosine);
      cabaneSunFilter *= mix(1.,planes/max(cosine,.01),outdoorLight*.42);
    }
  #endif
`;

export const windowLightResponse = /* glsl */ `
  vec3 roomView = (isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)) * mat3(viewMatrix);
  vec3 facing = inverseTransformDirection(normal,viewMatrix);
  float cabaneGrazing = pow(1.-clamp(dot(facing,roomView),0.,1.),4.);
  float windowSpec = 0.;
  // Open shade picks up the sky, while soffits and the foot of the facade
  // receive warmer light reflected from the paving.
  if (outdoorLight>0.) {
    float lower = 1.-smoothstep(.15,2.1,roomPos.y-cabaneElevation);
    float bounce = clamp(.28-.72*facing.y+.34*lower,0.,1.);
    vec3 fill = mix(vec3(.81,.94,1.08),vec3(1.43,1.16,.83),bounce);
    reflectedLight.indirectDiffuse *= mix(vec3(1.),fill,outdoorLight);
  }
  if (indoor > 0.) {
    float sky = length(direction);
    vec3 incoming = direction / max(.001,sky);
    float focus = clamp(sky/max(.001,flux),0.,1.);
    float diffuse = mix(.24,max(0.,dot(incoming,facing)),focus)*flux;
    // The projected source broadens with apparent area and surface roughness.
    float highlight = max(0.,dot(reflect(-roomView,facing),incoming));
    float exposure = indoor * day;
    float exponent = mix(50.,6.,flux);
    #ifdef STANDARD
      float gloss = 1.-material.roughness;
      exponent = mix(3.,exponent,gloss);
    #endif
    windowSpec = pow(highlight,exponent)*sky*exposure;
    float underside = max(0.,-roomNormal.y);
    // Warm light from the floor on downward-facing surfaces and the reflected
    // image of the sky on the opposing side of the house.
    float shade = smoothstep(.02,.52,-dot(incoming.xz,windowSun.xz));
    // The floor is a large reflected source. Keep sharp leaves in the
    // sunbeam, but merge them into a soft pool high on the opposite wall.
    float heightFade = smoothstep(.5,1.05,(roomPos.y-cabaneElevation)/cabaneHeight);
    float soft = max(smoothstep(.03,.55,underside),heightFade*.84);
    float leafLight = mix(mix(canopy.g,canopy.r,.61),canopy.b,soft);
    float spill = garden*(.43+shade)*(1.-.84*soft)*max(0.,leafLight-.13);
    float ground = max(0.,dot(facing,vec3(incoming.x,.48,incoming.z)));
    vec3 bounce = vec3(1.,.71,.52)*(.067+.12*flux+underside*(.137+.19*flux));
    bounce += vec3(1.,.65,.39) * flux*(.16+.36*shade+2.3*spill)*(.075+.925*ground);
    bounce += vec3(1.,.63,.37) * underside * garden * canopy.b * flux * .21;
    vec3 windowRadiance = (bounce+vec3(.95,.94,1.)*(.74*diffuse))*exposure;
    reflectedLight.indirectDiffuse *= mix(vec3(1.),vec3(.39,.34,.34),exposure);
    #ifdef STANDARD
      reflectedLight.indirectDiffuse += material.diffuseContribution*windowRadiance;
      vec3 grazing = mix(material.specularColorBlended,vec3(1.),cabaneGrazing);
      reflectedLight.indirectSpecular += vec3(1.,.9,.78) * grazing * windowSpec * (.98+3.45*gloss)*gloss;
    #else
      reflectedLight.indirectDiffuse += diffuseColor.rgb*windowRadiance;
    #endif
  }
`;
