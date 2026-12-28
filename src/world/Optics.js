// WebGL port of Abyssal Garden's W_WATER, W_SURF and depth-integrated W_RAYS.
// Maksymilian Dendura, MIT (public/licenses/abyssal-garden.txt).
import * as T from "three";
import { camera, clock, scene } from "../kit";

function quad(fragmentShader, uniforms) {
  return new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: "varying vec2 st;\n" + fragmentShader,
    }),
  );
}
export function optics(uniforms) {
  const tile = new T.WebGLRenderTarget(384, 384, {
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  uniforms.wave = { value: tile.texture };
  const waves = quad(
    `
    uniform float clock;
    const vec3 harmonics[10]=vec3[10](
      vec3(1.,2.,1.),vec3(-2.,1.,.9),vec3(3.,1.,.6),vec3(1.,-4.,.5),vec3(4.,3.,.4),
      vec3(-3.,5.,.32),vec3(6.,-2.,.28),vec3(5.,7.,.2),vec3(-8.,3.,.18),vec3(2.,11.,.14));
    void main(){
      vec2 p=st*6.283185,i=p;
      float c=0.;
      for(int j=1;j<=5;j++){
        float t=(clock*.45+23.)*(1.-3.5/float(j));
        i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
        float s=sin(i.x+t),k=cos(i.y+t);
        c+=abs(s*k)/(1.25*sqrt(s*s+k*k)+.0001);
      }
      c=pow(abs(1.17-pow(c*.2,1.4)),8.);
      vec2 uv=p+.126*vec2(sin(p.y*2.+.628*clock),cos(p.x*3.-.44*clock)),slope=vec2(0.);
      float height=0.;
      for(int j=0;j<10;j++){
        vec3 k=harmonics[j];
        float a=dot(k.xy,uv)+clock*(.5+.35*sqrt(length(k.xy)))*(j%2==0?1.:-1.)+float(j)*1.7;
        slope+=k.xy*k.z*cos(a);
        height+=k.z*sin(a);
      }
      gl_FragColor=vec4(c*.42,.5+.11*height,.5+slope*.041);
    }`,
    { clock },
  );
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
  });
  const size = new T.Vector2();
  const volume = quad(
    `
    uniform sampler2D image,depth,wave;
    uniform mat4 invProj,eye;
    uniform float clock,day,rain;
    uniform vec3 sunDir;
    float pattern(vec2 p){
      return texture2D(wave,p/22.).r + texture2D(wave,p.yx/11.+.23).r*.45;
    }
    void main(){
      vec4 ray=invProj*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);
      vec3 delta=mat3(eye)*(ray.xyz/ray.w),origin=eye[3].xyz;
      float d=min(length(delta),140.);
      vec3 rd=normalize(delta),p=origin+rd*d;
      vec3 light=normalize(vec3(sunDir.x*.48,.89,sunDir.z*.48));
      vec2 slope=light.xz/light.y;
      float jitter=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float shafts=0.;
      float stepLen=min(d,65.)/12.;
      for(int i=0;i<12;i++){
        float dist=(float(i)+.41+.18*jitter)*stepLen;
        vec3 q=origin+rd*dist;
        vec2 projected=q.xz-q.y*slope;
        float mask=textureLod(wave,projected/57.,1.3).r;
        shafts+=smoothstep(.115,.62,mask)*exp(.019*q.y-.046*dist)*stepLen;
      }
      float power=day*(1.-rain*.68);
      vec3 tint=mix(vec3(.005,.055,.13),vec3(.032,.29,.32),
          clamp(.36+rd.y*.63+origin.y*.008,0.,1.))*(.21+.79*day);
      vec3 col=texture2D(image,st).rgb;
      vec3 transmission=exp(-d*vec3(.022,.012,.009));
      transmission*=1.-smoothstep(55.,135.,d);
      float caustic=pattern(p.xz-p.y*slope)*power*exp(.04*min(p.y,0.));
      col*=1.+3.2*caustic*smoothstep(.1,1.,-p.y);
      col=mix(tint,col,transmission);
      col+=vec3(.55,.94,.83)*power*shafts*(.014+.035*pow(max(dot(rd,light),0.),4.));
      col*=1.-.46*dot(st-.5,st-.5);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    {
      ...uniforms,
      image: { value: target.texture },
      depth: { value: target.depthTexture },
      invProj: { value: camera.projectionMatrixInverse },
      eye: { value: camera.matrixWorld },
    },
  );
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let last = -10;
  return (renderer, indoors) => {
    const below = camera.position.y < 0;
    if (!indoors && clock.value - last > (below ? 1 / 40 : 1 / 24) || clock.value < last) {
      renderer.setRenderTarget(tile);
      renderer.render(waves, flat);
      last = clock.value;
    }
    if (below) {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
    }
    renderer.setRenderTarget(below ? target : null);
    renderer.render(scene, camera);
    if (below) {
      renderer.setRenderTarget(null);
      renderer.render(volume, flat);
    }
  };
}

export const underside = `
  vec3 incident=-V;
  vec3 normal=-N;
  float ci=max(dot(incident,N),0.);
  float k=1.-1.769*(1.-ci*ci);
  vec3 rr=refract(incident,normal,1.33);
  float sd=max(dot(rr,sunDir),0.);
  float fr=pow(1.-sqrt(max(k,0.)),5.);
  vec3 sky=vec3(.35,.86,.97)*clamp(1.+3.8*(n.x*.6-n.y*.8),.25,3.)
      +vec3(1.,.95,.85)*(pow(sd,60.)*1.3+pow(sd,500.)*12.);
  vec3 col=mix(vec3(.012,.108,.13)*(1.+n.x),sky*(1.-fr),smoothstep(0.,.22,k));
  gl_FragColor=vec4(col*(.065+.93*day)*(1.-rain*.34),1.);
`;
