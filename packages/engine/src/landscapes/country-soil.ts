// The same world coordinates shade the parcel, the feathered edges of its paths
// and the surveyed cap. Turn the sampled normals back with each patch of grass.
export const lawn = /* glsl */ `
  vec2 groundUV=mat2(.86,.51,-.51,.86)*lawnMeters;
  float growth=.64*turfNoise(groundUV*.16)+.36*turfNoise(groundUV*.51+17.);
  float warmth=smoothstep(.18,.84,growth);
  float blades=0.;
  #ifdef USE_MAP
    mat2 first=mat2(.8,.6,-.6,.8),second=mat2(.28,-.96,.96,.28);
    vec2 point=lawnMeters+vec2(sin(lawnMeters.y*.53),sin(lawnMeters.x*.49))*.12;
    vec4 a=texture2D(map,first*point/2.5);
    vec4 b=texture2D(map,second*point/2.5+vec2(.31,.61));
    float patchBlend=smoothstep(.31,.68,growth+.08*(a.g-b.g));
    vec4 turfDetail=mix(a,b,patchBlend);
    blades=turfDetail.g-.5;
    grassRoughness=turfDetail.a;
    grassNormal=mix((a.rb*2.-1.)*first,(b.rb*2.-1.)*second,patchBlend);
  #endif
  float grey=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  vec3 meadowTint=mix(vec3(.39,.83,.76),vec3(.95,1.04,.64),warmth);
  diffuseColor.rgb=mix(vec3(grey),diffuseColor.rgb,.85)*meadowTint
    *max(.18,1.+blades*1.72+(growth-.5)*.32);

  // Both meshes sample one planting mask across the parcel edge. Red follows
  // drifts, green anchors crowns, blue is canopy cover, alpha is window mulch.
  if(hasDuff){
    vec2 bedUv=(lawnMeters-bedBounds.xy)/bedBounds.zw;
    vec2 maskEdge=min(bedUv,1.-bedUv)*bedBounds.zw;
    vec4 bed=texture2D(bedMask,bedUv)*smoothstep(0.,1.5,min(maskEdge.x,maskEdge.y));
    diffuseColor.rgb*=(1.-bed.b*.29)*(1.-.5*bed.g);
    if(bed.r>.01 || bed.a>.01){
      float coverage=smoothstep(.09,.78,bed.r*(.67+.6*turfNoise(lawnMeters*1.5)));
      vec3 understory=mix(vec3(.58,.77,.56),vec3(.34,.50,.40),bed.b);
      diffuseColor.rgb*=mix(vec3(1.),understory,bed.r);
      mat2 turn=mat2(.89,.456,-.456,.89);
      vec2 debrisUv=turn*lawnMeters/2.4;
      vec3 leaves=texture2D(duff,debrisUv).rgb;
      float pockets=smoothstep(.22,.74,turfNoise(lawnMeters*.38)*.62+turfNoise(lawnMeters*1.77)*.38);
      diffuseColor.rgb=mix(diffuseColor.rgb,leaves*vec3(.59,.66,.53),coverage*(.08+.16*pockets+.48*bed.b*pockets));
      float mulch=smoothstep(.04,.44,bed.a+.28*blades)*smoothstep(0.,.04,bed.a);
      diffuseColor.rgb=mix(diffuseColor.rgb,leaves*vec3(.62,.54,.42),mulch*.86)*(1.-.56*bed.a);
      vec2 grainNormal=texture2D(duffNormal,debrisUv).rg*2.-1.;
      grassNormal+=grainNormal*turn*max(coverage,mulch)*1.12;
    }
  }
`;

// Blend the three projections of the scree scan by surface orientation. No
// longitude seams or stretched rock stripes at the poles and vertical faces.
export const uplands = /* glsl */ `
  float land=planetBiome.y, height=planetBiome.x-1.;
  float meadow=clamp(.48+height*2.5+.24*sin(planetMeters.x*.052+planetMeters.z*.024)
                     +.14*sin(planetMeters.y*.069-planetMeters.z*.041),0.,1.);
  vec3 turf=mix(vec3(.049,.107,.049),vec3(.188,.20,.061),meadow);
  vec2 soil=planetMeters.xy*.31+planetMeters.z*vec2(.17,-.23);
  float seams=turfNoise(soil*.62);
  float bed=height*27.+.27*sin(planetMeters.z*.18)+.19*sin(planetMeters.x*.22);
  vec3 stone=mix(vec3(.096,.108,.107),vec3(.255,.219,.176),
                 clamp(.51+height*2.2+.18*sin(bed*2.3),0.,1.));
  float mineral=smoothstep(.14,.74,planetBiome.z+.34*(seams-.5));
  float gravel=1.-smoothstep(.003,.018,land);
  vec3 ground=mix(mix(turf,stone,mineral),vec3(.19,.168,.126),gravel);
  if(hasFell){
    vec3 n=abs(vNormal*mat3(viewMatrix));
    vec3 weight=n*n;
    weight/=max(.001,dot(weight,vec3(1.)));
    vec3 p=planetMeters*.105;
    vec3 scree=texture2D(fell,p.yz).rgb*weight.x
              +texture2D(fell,p.zx).rgb*weight.y
              +texture2D(fell,p.xy).rgb*weight.z;
    float grit=dot(scree,vec3(5.5,6.6,1.3));
    ground*=clamp(mix(1.,grit,.65+.34*mineral),.48,1.85);
  }
  ground*=(.86+.25*seams)*(.64+.36*smoothstep(0.,.006,land));
  float farMix=smoothstep(14.,36.,edge);
  diffuseColor.rgb=mix(diffuseColor.rgb,ground,farMix);
  grassNormal*=1.-farMix;
`;
