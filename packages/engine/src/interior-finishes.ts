export const finishProjection = /* glsl */ `
#ifdef CABANE_OAK_HORIZONTAL
  #define CABANE_OAK
#endif

// UV-mapped veneers already carry a board-specific cut and grain direction.
#if !defined(USE_MAP) && (defined(CABANE_LINEN) || defined(CABANE_WOOL) || defined(CABANE_VELVET) || defined(CABANE_RATTAN) || defined(CABANE_OAK) || defined(CABANE_STONE) || defined(CABANE_TERRACOTTA))
  #define CABANE_GRAIN
  // The neutral scans store XY relief as chroma around luminance. Rotate
  // that slope out of each projection plane before blending rounded edges.
  vec3 cabaneSample(vec2 uv) {
    vec3 scan = texture2D(cabaneGrain, uv).rgb;
    float shade = dot(scan, vec3(.2126, .7152, .0722));
    return vec3(scan.rb - shade, shade - .502);
  }

  vec4 cabaneBoxGrain(vec3 p, vec3 n, vec2 span) {
    #ifdef CABANE_WOOL
      // Warp and weft yarns run continuously through a rug's coloured
      // inlays. Project the whole pile on its flat backing in two taps.
      vec3 yarn = cabaneSample(p.xz/span);
      vec3 nap = cabaneSample(p.zx*vec2(1.82,1.37)).yxz;
      vec3 fibre = yarn + nap*.31;
      return vec4(fibre.x,0.,fibre.y,fibre.z);
    #else
    vec3 w = n*n; w *= w; w *= w;
    w /= max(dot(w,vec3(1.)),.0001);
    #ifdef CABANE_OAK_HORIZONTAL
      vec3 x = cabaneSample(p.yz/span).yxz*w.x;
      vec3 y = cabaneSample(p.zx/span).yxz*w.y;
      vec3 z = cabaneSample(p.yx/span).yxz*w.z;
    #else
      vec3 x = cabaneSample(p.zy/span)*w.x;
      vec3 y = cabaneSample(p.xz/span)*w.y;
      vec3 z = cabaneSample(p.xy/span)*w.z;
    #endif
    vec3 slope = vec3(y.x+z.x, x.y+z.y, x.x+y.y);
    return vec4(slope - n*dot(n,slope), x.z+y.z+z.z);
    #endif
  }
#endif
`;

export const surface = /* glsl */ `
  vec3 roomNormal = inverseTransformDirection(normal,viewMatrix);
  vec3 roomPos = cameraPosition - vViewPosition * mat3(viewMatrix);
  #ifdef CABANE_GRAIN
    if (cabaneDetail) {
      // Metres across and along the fibres. Mipmaps filter the weave out
      // at room scale, retaining broad changes in the yarn and wood figure.
      #if defined(CABANE_LINEN)
        vec2 span = vec2(.76);
        float contrast = 1.37, relief = 1.24;
      #elif defined(CABANE_VELVET)
        vec2 span = vec2(.52,.67);
        float contrast = 1.28, relief = .91;
      #elif defined(CABANE_WOOL)
        vec2 span = vec2(2.05,3.32);
        float contrast = 1.53, relief = 1.78;
      #elif defined(CABANE_RATTAN)
        vec2 span = vec2(1.32,1.75);
        float contrast = 1.85, relief = 2.2;
      #elif defined(CABANE_OAK)
        vec2 span = vec2(.86,2.13);
        float contrast = .88, relief = .51;
      #elif defined(CABANE_STONE)
        vec2 span = vec2(2.4);
        float contrast = .55, relief = 0.;
      #else
        vec2 span = vec2(.54);
        float contrast = .73, relief = 1.15;
      #endif
      vec4 grain = cabaneBoxGrain(roomPos,roomNormal,span);
      normal=normalize(normal+mat3(viewMatrix)*grain.xyz*relief);
      diffuseColor.rgb*=max(.5,1.+contrast*grain.w);
    }
  #elif defined(CABANE_PLASTER)
    if (cabaneDetail) {
      // One projection spans adjacent slabs without a seam at the ridge.
      vec3 coat = texture2D(cabaneGrain,roomPos.xz*.61).rgb;
      float grain = dot(coat,vec3(.2126,.7152,.0722));
      diffuseColor.rgb *= 1.+.32*(grain-.502);
    }
  #elif defined(CABANE_OAK) && defined(USE_MAP)
    if (cabaneDetail) {
      // The sRGB veneer averages .85 in linear light. Bring out the pores
      // in that same sample, leaving the stain and its mean value intact.
      diffuseColor.rgb*=clamp(1.+.55*(sampledDiffuseColor.g-.85),.73,1.13);
    }
  #endif
`;

export const finishResponse = /* glsl */ `
  #if defined(CABANE_METAL) || defined(CABANE_CERAMIC) || defined(CABANE_STONE) || defined(CABANE_OAK) || defined(CABANE_LINEN) || defined(CABANE_VELVET) || defined(CABANE_WOOL) || defined(CABANE_RATTAN)
    if (cabaneDetail) {
      // Recover incident light from the already shadowed toon pass. This
      // keeps the sheen in sun patches, dims it in shade and costs no tap.
      vec3 luma = vec3(.2126,.7152,.0722);
      float pigment = max(.035,dot(diffuseColor.rgb,luma));
      float key = dot(reflectedLight.directDiffuse,luma)/pigment;
      float fill = min(1.4,key+dot(reflectedLight.indirectDiffuse,luma)/pigment);
      #if defined(CABANE_LINEN) || defined(CABANE_VELVET) || defined(CABANE_WOOL) || defined(CABANE_RATTAN)
        float grazing = 1.-clamp(dot(facing,roomView),0.,1.);
        vec3 fibres = mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),.52);
        #if defined(CABANE_VELVET)
          float sheen = .07+.61*grazing*grazing;
        #elif defined(CABANE_WOOL)
          float sheen = .095*grazing;
        #else
          float sheen = .25*grazing*grazing;
        #endif
        reflectedLight.indirectDiffuse+=fibres*(sheen*fill+.08*windowSpec);
      #else
        vec3 ray = reflect(-roomView,facing);
        float spec = 0.;
        #if NUM_DIR_LIGHTS > 0
          float alignment = clamp(dot(mat3(viewMatrix)*ray,directionalLights[0].direction),0.,1.);
          spec = pow(alignment,24.)*min(1.3,key)*day;
        #endif
        #if defined(CABANE_METAL)
          // Brushed hardware reflects the warm floor, cooler sky and
          // window bands. Keep the chosen metal tint under artificial light.
          vec3 surround = mix(vec3(.58,.47,.36),vec3(.86,.95,1.),smoothstep(-.4,.45,ray.y));
          float glint = smoothstep(.83,.99,max(abs(ray.x),abs(ray.z)))+.75*smoothstep(.71,.95,abs(ray.y));
          vec3 metal = mix(diffuseColor.rgb,vec3(1.),.3*cabaneGrazing);
          reflectedLight.directDiffuse*=.62;
          reflectedLight.indirectDiffuse*=.48;
          reflectedLight.indirectDiffuse+=metal*(fill*(surround+glint)+2.4*windowSpec+2.*spec);
        #elif defined(CABANE_OAK)
          reflectedLight.indirectDiffuse+=vec3(1.,.94,.85)*(.14*windowSpec+.08*fill*cabaneGrazing+.12*spec);
        #elif defined(CABANE_STONE)
          reflectedLight.indirectDiffuse+=vec3(.93,.97,1.)*(.46*windowSpec+.21*fill*cabaneGrazing+.29*spec);
        #else
          reflectedLight.indirectDiffuse+=vec3(1.)*(.76*windowSpec+.19*fill*cabaneGrazing+.45*spec);
        #endif
      #endif
    }
  #elif defined(CABANE_GLASS) || defined(CABANE_MIRROR)
    if (cabaneDetail) reflectedLight.indirectDiffuse+=vec3(.92,.958,1.)*(.25*cabaneGrazing*day+windowSpec);
  #elif defined(CABANE_TERRACOTTA)
    if (cabaneDetail) reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.09*windowSpec+.035*day*cabaneGrazing);
  #elif defined(CABANE_TREE_BARK)
    // Warm ground bounce softens the cold sky tint in the bark furrows.
    reflectedLight.indirectDiffuse *= 1. + day*vec3(1.59,1.07,.62);
  #elif defined(CABANE_LEAF) && defined(USE_MAP) && NUM_DIR_LIGHTS == 1
    // At the end of the light loop directLight contains the shadowed sun.
    // Thin leaves pass warm light through their backs and reflect a soft
    // glint along the fold. Use the existing scan to spare the woody stem.
    vec3 sun = directLight.color * RECIPROCAL_PI;
    float back = saturate(.18 - .88*dot(normal,directLight.direction));
    float through = saturate(-dot(geometryViewDir,directLight.direction));
    float green = smoothstep(.015,.16,sampledDiffuseColor.g - .75*sampledDiffuseColor.r);
    vec3 transmitted = diffuseColor.rgb * vec3(1.86,1.35,.61) * back * (.53+1.65*through*through);
    float sheen = smoothstep(.79,.99,dot(reflect(-geometryViewDir,normal),directLight.direction));
    reflectedLight.directDiffuse += sun * green * (transmitted + .082*sheen);
    reflectedLight.indirectDiffuse *= 1. + day * green * vec3(1.28,.78,.42);
  #elif defined(CABANE_LEAF)
    if (cabaneDetail) reflectedLight.indirectDiffuse+=vec3(1.)*(.31*windowSpec+.08*day*cabaneGrazing);
  #endif
`;
