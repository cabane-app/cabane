export const finishProjection = /* glsl */ `
#ifdef CABANE_OAK_HORIZONTAL
  #define CABANE_OAK
#endif

// UV-mapped veneers already carry a board-specific cut and grain direction.
#if !defined(USE_MAP) && (defined(CABANE_LINEN) || defined(CABANE_RATTAN) || defined(CABANE_OAK) || defined(CABANE_STONE) || defined(CABANE_TERRACOTTA))
  #define CABANE_GRAIN
  // The neutral scans store XY relief as chroma around luminance. Rotate
  // that slope out of each projection plane before blending rounded edges.
  vec3 cabaneSample(vec2 uv) {
    vec3 scan = texture2D(cabaneGrain, uv).rgb;
    float shade = dot(scan, vec3(.2126, .7152, .0722));
    return vec3(scan.rb - shade, shade - .502);
  }

  vec4 cabaneBoxGrain(vec3 p, vec3 n, vec2 span) {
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
        vec2 span = vec2(.94);
        float contrast = 1.65, relief = 1.4;
      #elif defined(CABANE_RATTAN)
        vec2 span = vec2(1.32,1.75);
        float contrast = 1.85, relief = 2.2;
      #elif defined(CABANE_OAK)
        vec2 span = vec2(.78,1.86);
        float contrast = 1.24, relief = .59;
      #elif defined(CABANE_STONE)
        vec2 span = vec2(1.72);
        float contrast = .96, relief = 0.;
      #else
        vec2 span = vec2(.54);
        float contrast = .73, relief = 1.15;
      #endif
      vec4 grain = cabaneBoxGrain(roomPos,roomNormal,span);
      normal=normalize(normal+mat3(viewMatrix)*grain.xyz*relief);
      diffuseColor.rgb*=max(.5,1.+contrast*grain.w);
    }
  #elif defined(CABANE_OAK) && defined(USE_MAP)
    if (cabaneDetail) {
      // The sRGB veneer averages .85 in linear light. Bring out the pores
      // in that same sample, leaving the stain and its mean value intact.
      diffuseColor.rgb*=clamp(1.+.87*(sampledDiffuseColor.g-.85),.73,1.13);
    }
  #endif
`;

export const finishResponse = /* glsl */ `
  #if defined(CABANE_METAL) || defined(CABANE_GLASS) || defined(CABANE_MIRROR) || defined(CABANE_CERAMIC) || defined(CABANE_STONE) || defined(CABANE_OAK) || defined(CABANE_LINEN) || defined(CABANE_LEAF) || defined(CABANE_RATTAN) || defined(CABANE_TERRACOTTA)
    if(cabaneDetail){
      #if defined(CABANE_METAL)
        vec3 reflected=reflect(-roomView,facing);
        float band=smoothstep(.73,.92,abs(reflected.y))+1.2*smoothstep(.965,.99,abs(reflected.x))+.7*smoothstep(.935,.995,abs(reflected.z));
        reflectedLight.indirectDiffuse*=1.-.78*day;
        reflectedLight.directDiffuse*=1.-.54*day;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(day*(band+.052)+3.6*windowSpec);
      #elif defined(CABANE_GLASS) || defined(CABANE_MIRROR)
        reflectedLight.indirectDiffuse+=vec3(.92,.958,1.)*(.25*cabaneGrazing*day+windowSpec);
      #elif defined(CABANE_LINEN) || defined(CABANE_RATTAN)
        // The soft fibre rim picks up skylight even on dark upholstery.
        reflectedLight.indirectDiffuse+=sqrt(diffuseColor.rgb)*(.28*cabaneGrazing*day+.07*windowSpec);
      #elif defined(CABANE_CERAMIC)
        reflectedLight.indirectDiffuse+=vec3(1.)*(.76*windowSpec+.17*day*cabaneGrazing);
      #elif defined(CABANE_OAK)
        reflectedLight.indirectDiffuse+=vec3(1.,.96,.89)*(.19*windowSpec+.065*day*cabaneGrazing);
      #elif defined(CABANE_TERRACOTTA)
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.09*windowSpec+.035*day*cabaneGrazing);
      #else
        reflectedLight.indirectDiffuse+=vec3(1.)*(.31*windowSpec+.08*day*cabaneGrazing);
      #endif
    }
  #endif
`;
