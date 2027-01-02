export const contourFragmentShader = /* glsl */ `
  uniform bool simsStyle;
  uniform bool studioLighting;
  uniform bool contactShading;
  uniform bool lightContacts;
  uniform float airStrength;
  uniform vec3 sunInView;
  uniform vec2 rayScale;
  #ifdef GARDEN_SHAFTS
    uniform highp sampler2DShadow sunDepth;
    uniform mat4 viewToShadow;
  #endif
  uniform float pixelScale;
  uniform float inkStrength;
  uniform sampler2D beauty;
  uniform sampler2D importedDepth;
  uniform bool hasImportedModels;
  uniform sampler2D sceneDepth;
  uniform vec2 texel;
  uniform float nearPlane;
  uniform float farPlane;
  uniform bool perspective;
  uniform vec3 ink;
  varying vec2 vUv;
  #include <packing>
  float viewDistance(float d) {
    return perspective ? -perspectiveDepthToViewZ(d, nearPlane, farPlane)
                       : -orthographicDepthToViewZ(d, nearPlane, farPlane);
  }
  float distanceAt(vec2 uv) {
    return viewDistance(texture2D(sceneDepth, uv).x);
  }
  // Opposite horizon angles cancel on a plane, even when it is steep. Only
  // nearby concave details should shade one another across a depth boundary.
  float cavity(vec4 dz, float radius) {
    vec4 horizon = dz * inversesqrt(dz * dz + radius * radius);
    vec2 gap = max(abs(dz.xz), abs(dz.yw));
    vec2 weight = smoothstep(vec2(.009), vec2(.021), gap)
                * (1.0 - smoothstep(vec2(.085), vec2(.34), gap));
    return dot(max(horizon.xz + horizon.yw - .085, vec2(0.0)), weight);
  }
  // Four horizon samples at a common radius. Integer offsets ensure each
  // opposite pair lands on the same slope even with nearest depth sampling.
  float ring(float center, float unit, vec2 delta) {
    delta=round(delta);
    vec2 a=delta*texel,b=vec2(-delta.y,delta.x)*texel;
    if (any(lessThan(min(vUv,1.-vUv),max(abs(a),abs(b))))) return 0.;
    vec4 depth=vec4(distanceAt(vUv-a),distanceAt(vUv+a),distanceAt(vUv-b),distanceAt(vUv+b));
    return cavity(center-depth,unit*length(delta));
  }
  float softContact(float center, float unit, float tight) {
    // Keep near contact fixed at the join and turn successive pairs so
    // shallow reveals and pitched ceilings get a stable grazing gradient.
    float reach = clamp(.12/unit, 5., 35.);
    float inner = ring(center,unit,vec2(max(1., reach*.08)));
    float mid = ring(center,unit,vec2(.32,.115)*reach);
    float outer = ring(center,unit,vec2(.72,-.44)*reach);
    // Broad occluders cover several radii. Fade isolated outer taps so a
    // slender curtain rod or lamp cannot stamp distant copies on the wall.
    outer *= smoothstep(.02,.58,mid+inner);
    mid *= .34 + .66*smoothstep(.04,.65,inner);
    return 1.-min(.61,.18*tight+.126*inner+.094*mid+.067*outer);
  }
  float contact(float center, vec4 neighbors) {
    float unit = pixelScale * (perspective ? center : 1.0);
    float tight = cavity(center - neighbors, unit);
    if(lightContacts) return 1. - min(.39, .215*tight);
    if(perspective) return softContact(center,unit,tight);
    // Reuse the four contour samples, then reach diagonally about 10 cm.
    // Cap the footprint on close-ups, with no noise or temporal history.
    float stride = clamp(floor(0.07 / unit + 0.5), 1.0, 7.0);
    vec2 a = texel * stride, b = vec2(a.x, -a.y);
    if (any(lessThan(min(vUv, 1.0 - vUv), a))) return 1.0;
    vec4 diagonal = vec4(distanceAt(vUv - a), distanceAt(vUv + a),
                         distanceAt(vUv - b), distanceAt(vUv + b));
    float broad = cavity(center - diagonal, unit * stride * 1.4142);
    return 1.0 - min(0.46, 0.16 * tight + 0.13 * broad);
  }
  // Scatter sunlight in the air between the eye and the surface. The depth
  // buffer already excludes the sky. Keep near wall and room details clear.
  vec3 airLight(vec3 color, float center) {
    vec3 ray = vec3((2.*vUv-1.)*rayScale,-1.);
    float lengthToEye = length(ray);
    float sun = max(0.,dot(ray/lengthToEye,sunInView));
    float forward = sun*sun;
    forward *= forward;
    forward *= forward;
    float path = max(0.,center*lengthToEye - 6.);
    float haze = airStrength*path/(327.+path);
    vec3 light = mix(vec3(.235,.396,.576),vec3(.89,.645,.35),forward);
    vec3 air = mix(color,light,min(haze,.42));
    #ifdef GARDEN_SHAFTS
      // Reuse the directional shadow map along the first few metres of
      // backlit rays. A fixed subpixel stagger breaks up sampling planes.
      if(sun>.62 && center>1.) {
        float reach = min(center,18.);
        vec3 stride = mat3(viewToShadow)*ray*(reach/6.);
        float jitter = fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        vec3 p = viewToShadow[3].xyz + jitter*stride;
        float exposed = 0.;
        for(int i=0;i<6;i++) {
          vec3 sides = min(p,1.-p);
          float border = smoothstep(0.,.09,min(sides.x,min(sides.y,sides.z)));
          exposed += texture(sunDepth,p)*border;
          p += stride;
        }
        float warmth = smoothstep(.62,1.,sun)*(.28+forward*forward);
        air += vec3(1.,.72,.39)*(.0013*warmth*exposed*reach*airStrength);
      }
    #endif
    return air;
  }
  vec3 studioColor(vec3 color, bool backdrop) {
    vec2 offset = vUv - vec2(0.47, 0.54);
    float falloff = smoothstep(0.02, 0.42, dot(offset, offset));
    if (backdrop) {
      // Modulate the actual sky, weather and plinth shadow together.
      vec3 center = mix(vec3(1.6, 1.8, 2.0), vec3(1.04, 1.09, 1.1),
                        smoothstep(0.05, 0.5, color.g));
      return color * mix(center, vec3(0.34, 0.52, 0.63), falloff);
    }
    float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float shade = 1.0 - smoothstep(0.02, 0.32, light);
    // Keep dark upholstery readable and preserve the hue of bright emitters.
    vec3 lifted = color + vec3(0.004, 0.006, 0.010) * shade;
    return lifted * (1.0 - 0.135 * falloff);
  }
  void main() {
    vec4 surface = texture2D(beauty, vUv);
    float depth = texture2D(sceneDepth, vUv).x;
    float center = viewDistance(depth);
    vec2 dx = vec2(texel.x, 0.0), dy = vec2(0.0, texel.y);
    float left = distanceAt(vUv - dx), right = distanceAt(vUv + dx);
    float down = distanceAt(vUv - dy), up = distanceAt(vUv + dy);
    // Subtract the opposite slope to exclude coplanar and continuously slanted faces.
    float jump = max(max(right - center - abs(center - left), left - center - abs(center - right)),
                     max(up - center - abs(center - down), down - center - abs(center - up)));
    float threshold = max(0.075, center * 0.004);
    float edge = smoothstep(threshold, threshold * 2.0, jump);
    if (hasImportedModels && abs(texture2D(importedDepth, vUv).x - depth) < 0.000001) edge = 0.0;
    vec3 shadedInk = mix(surface.rgb * 0.42, min(ink, surface.rgb * .62), 0.35);
    vec3 color = mix(surface.rgb, shadedInk, edge * (simsStyle ? 0.0 : inkStrength));
    if (contactShading && depth < 1.0) {
      color *= contact(center, vec4(left, right, down, up));
    }
    if (studioLighting) {
      if(airStrength > 0. && depth < 1.) color = airLight(color,center);
      color = studioColor(color, !perspective && depth == 1.0);
    }
    if (simsStyle) {
      float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = max(vec3(0.0), mix(vec3(luminance), color, 1.12));
    }
    gl_FragColor = vec4(color, surface.a);
    #include <tonemapping_fragment>
    if (studioLighting) {
      float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.rgb = max(vec3(0.0), mix(vec3(luma), gl_FragColor.rgb, 1.12));
    }
    #include <colorspace_fragment>
  }
`;
