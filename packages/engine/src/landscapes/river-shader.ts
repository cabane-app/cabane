import { stoneCount, strikeX } from "./river-course";

// The land and water share one curved, opaque surface. No reflection pass,
// screen-depth texture, world-space UV seam, or screen-space foam halos.
export const riverUniforms = /* glsl */ `
  uniform vec4 riverClock; // time, paddle phase, wheel radius, planet radius
  uniform mat4 wheelFrame;
  uniform vec4 riverRocks[${stoneCount}];
  uniform sampler2D riverWaves;
  vec4 riverSlope(vec3 p, float t, float mip) {
    // Two oblique projections in metres avoid pinching on the curved globe.
    // Explicit mip levels keep glints stable when the whole river is visible.
    vec3 a=vec3(.92,.08,-.38), b=vec3(-.32,.71,-.63);
    vec3 c=vec3(.61,.79,.06), d=vec3(-.65,.45,.61);
    vec2 broad=vec2(dot(p,a),dot(p,b))/8.4+t*vec2(.022,.016);
    vec2 fine=vec2(dot(p,c),dot(p,d))/2.15+t*vec2(-.058,.031);
    vec4 swell=textureLod(riverWaves,broad,mip)-.5;
    vec4 chop=textureLod(riverWaves,fine+.17*swell.rg,mip+1.97)-.5;
    vec3 normalDelta=.18*(a*swell.r+b*swell.g)+.12*(c*chop.r+d*chop.g);
    return vec4(normalDelta,.5+.61*swell.a+.65*chop.a);
  }
`;

export const riverSurface = /* glsl */ `
  float shoreMeters = planetBiome.y * riverClock.w;
  float aa = max(.012, .65*fwidth(shoreMeters));
  float footprint = length(fwidth(planetMeters));
  float seaMask = 1.-smoothstep(-aa,aa,shoreMeters);
  float foam=0.;
  vec3 slope=vec3(0.);
  if(seaMask>0.){
    float t=riverClock.x;
    float speed=length(vRiverFlow);
    float mip=log2(max(.01,footprint*9.));
    // Two overlapping advection intervals restart at zero weight, so bends
    // don't stretch over time. Zero current leaves only wind on the lakes.
    float a=fract(t*.25), b=fract(a+.5);
    vec3 surface=planetMeters+.64*sin(planetMeters.yzx*.44+planetMeters.zxy*.26);
    vec3 p=surface-vRiverFlow*(a-.5)*4.6;
    vec3 q=surface-vRiverFlow*(b-.5)*4.6;
    float fade=smoothstep(0.,1.,abs(2.*a-1.));
    vec4 wave=mix(riverSlope(p,t,mip),riverSlope(q,t,mip),fade);
    slope=wave.xyz*(.64+.57*speed);
    float fleck=smoothstep(.22,.78,wave.a);
    float contact=(1.-smoothstep(.015,.23+aa,-shoreMeters))*(.12+.39*speed);

    // Probe only wet fragments near the stream. A broken wake trails each
    // boulder downstream, with the brightest whitewater on its upstream lip.
    if(speed>.25){
      for(int i=0; i<${stoneCount}; ++i){
        vec3 delta=planetMeters-riverRocks[i].xyz;
        float r=riverRocks[i].w;
        float along=clamp(dot(delta,vRiverFlow),0.,2.8*r);
        float gap=length(delta-.82*along*vRiverFlow)-r;
        contact=max(contact,(1.-smoothstep(-.06,.24+.19*r,gap))*(1.-.24*along/r));
      }
    }
    vec3 wheel=(wheelFrame*vec4(planetMeters,1.)).xyz/riverClock.z;
    if(dot(wheel,wheel)<9.){
      float phase=riverClock.y;
      float plume=length(vec2((wheel.x-.31)*.47,wheel.z));
      contact=max(contact,.77*(1.-smoothstep(.26,.65,plume)));
      for(int i=0;i<2;++i){
        float age=phase+float(i);
        vec2 delta=wheel.xz-vec2(${strikeX.toFixed(5)}+.35*age,0.);
        float d=length(delta);
        float crest=d-.66*age;
        float ring=(1.-smoothstep(.0,.13,abs(crest)))*(1.-.5*age)*smoothstep(0.,.16,age);
        slope+=.15*ring*(vec3(delta.x,0.,delta.y)*mat3(wheelFrame))/max(.01,d);
        contact=max(contact,ring);
      }
    }
    foam=smoothstep(.12,.95,contact*(.17+1.14*fleck));
    // Submerged banks fall away from the mapped shoreline, then level out.
    float path=max(0.,-shoreMeters)*.83;
    vec3 transmittance=exp(-vec3(1.37,.78,.65)*path);
    vec3 bed=mix(vec3(.095,.142,.084),vec3(.191,.25,.159),
                 turfNoise(planetMeters.xy*3.+planetMeters.z*vec2(.84,-1.77)));
    vec3 water=mix(vec3(.018,.085,.081),bed,transmittance);
    water*=.91+.18*fleck;
    water=mix(water,vec3(.65,.76,.76),foam*.74);
    diffuseColor.rgb=mix(diffuseColor.rgb,water,seaMask);
  }
`;

export const riverReflection = /* glsl */ `
  if(seaMask>0.){
    vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    float facing=clamp(dot(normal,eye),0.,1.);
    float fresnel=.028+.54*pow(1.-facing,4.);
    vec3 sky=airColor*(.68+.21*(1.-facing));
    #if NUM_DIR_LIGHTS > 0
      float lit=smoothstep(-.35,.20,dot(normal,directionalLights[0].direction));
      sky*=.28+.72*lit;
    #endif
    // Replace the indoor studio reflection with the outdoor sky only on water.
    // Keep direct sun highlights, scene shadows and all solid shore lighting.
    vec3 body=outgoingLight-reflectedLight.indirectSpecular;
    outgoingLight=mix(outgoingLight,mix(body,sky,fresnel*(1.-foam)),seaMask);
  }
`;
