const DEFAULT_TUNING = [1, 1, 0.5, 0];
const EMPTY_GEOMETRY = new Float32Array(8);
const ATLAS_TILE_SIZE = 640;
const ATLAS_TILE_COUNT = 3;
const FULL_CIRCLE = Math.PI * 2;
const MAX_TEXTURE_DIM = 2150;

function defaultEase(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Rasterize the type once at display resolution and sample it through a curved lens.
export function createPoster(canvas, options = {}) {
  const onContextLost = typeof options.onContextLost === 'function' ? options.onContextLost : null;
  const onContextRestored = typeof options.onContextRestored === 'function' ? options.onContextRestored : null;
  const easeFn = typeof options.ease === 'function' ? options.ease : defaultEase;

  const base = document.createElement('canvas');
  const pen = base.getContext('2d');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  const art = projectArt();

  const code = document.createElement('canvas');
  const ink = code.getContext('2d');
  code.width = 1024;
  code.height = 640;
  ink.fillStyle = '#131524';
  ink.fillRect(0, 0, 1024, 640);
  ink.font = '16px monospace';
  const lines = [
    'const engineer = {',
    '  name: "Priyanshu Tiwari",',
    '  stack: ["React", "Node.js"],',
    '  role: "Full Stack Engineer"',
    '}',
    'export default engineer',
    '// interface → API → data',
    'const frame = requestAnimationFrame',
  ];
  for (let x = 0; x < 1024; x += 344) {
    for (let i = 0; i < 28; i++) {
      ink.fillStyle = ['#a3dcff', '#e5d9ff', '#ff9576'][i % 3];
      ink.fillText(lines[(i + Math.round(x / 86)) % lines.length], x, i * 24);
    }
  }

  let previousFrame = -1;
  let cached = '';
  let contextLost = false;
  let draw;
  let disposeResources = () => {};

  const handleContextLost = (event) => {
    event.preventDefault();
    contextLost = true;
    onContextLost?.();
  };
  const handleContextRestored = () => {
    contextLost = false;
    cached = '';
    onContextRestored?.();
  };

  if (gl) {
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const prog = gl.createProgram();
    const compiledShaders = [];
    const createdTextures = [];
    let vertexBuffer = null;

    const cleanupWebGL = () => {
      for (const tex of createdTextures) gl.deleteTexture(tex);
      for (const part of compiledShaders) gl.deleteShader(part);
      if (vertexBuffer) gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(prog);
    };

    function shader(type, src) {
      const part = gl.createShader(type);
      gl.shaderSource(part, src);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(part);
        gl.deleteShader(part);
        cleanupWebGL();
        throw new Error(log || 'Shader compilation failed');
      }
      compiledShaders.push(part);
      gl.attachShader(prog, part);
    }

    shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
    shader(gl.FRAGMENT_SHADER, `precision highp float;
    uniform vec2 size,center;
    uniform float radius,paper,travel;
    uniform vec3 strain;
    uniform sampler2D poster,art,code;
    uniform float scan;
    uniform vec4 tuning;
    uniform vec4 scene;
    uniform vec4 motion,cluster,finale;
    uniform vec3 flow;
    // Smooth union of signed distances, with a local normal for each drop.
    vec3 joinGlass(vec3 a,vec3 b,float neck){
      float f=clamp(.5+.5*(b.z-a.z)/neck,0.,1.);
      vec3 joined=mix(b,a,f);
      joined.z-=neck*f*(1.-f);
      return joined;
    }
    vec4 sampleArt(vec2 p,float index){
      vec2 st=clamp(.5+.5*p,.001,.999);
      st.x=(st.x+index)/3.;
      return texture2D(art,st);
    }
    float peak(float d,float width){return exp(-abs(d)*width);}
    vec3 backdrop(vec2 uv,vec3 bg,float show){
      vec3 type=texture2D(poster,uv).rgb;
      return mix(type,mix(bg,type,.012*motion.w),show);
    }
    vec3 palette(float n) {
      return mix(mix(vec3(.64,.55,1.),vec3(1.,.42,.22),min(n,1.)),vec3(.28,.75,1.),max(n-1.,0.));
    }
    // Intersect the view ray with each tilted exhibit in camera space.
    // The focal plane is occupied by the refracting lens.
    vec3 exhibit(vec3 color,vec2 view,float index,float page,float amount){
      float dz=index-page;
      float dist=abs(dz);
      if(dist<.12 || dist>1.97) return color;
      float portrait=step(size.x,size.y);
      float side=mix(cos(page*3.141593),sign(dz),portrait);
      float z=1.+dist*.95;
      vec2 origin=vec2(side*mix(1.65,2.04,portrait)*dist,
                       -dz*mix(1.23,1.27,portrait));
      origin+=motion.xy*.12*dist;
      float yaw=-side*.41;
      vec3 axis=vec3(cos(yaw),0.,sin(yaw));
      vec3 normal=vec3(-axis.z,0.,axis.x);
      vec3 dir=vec3(view*.39,1.);
      vec3 anchor=vec3(origin*.39,z);
      float hit=dot(anchor,normal)/max(.08,dot(dir,normal));
      vec3 local=(dir*hit-anchor)/.39;
      vec2 st=vec2(dot(local,axis),local.y);
      st.y+=.085*side*st.x;
      vec2 corner=abs(st)-vec2(.77,.62);
      float edge=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.12;
      if(edge>.03) return color;
      float alpha=amount*smoothstep(.12,.63,dist)*(1.-smoothstep(1.04,1.97,dist));
      float stroke=1.-smoothstep(.004,.018,abs(edge));
      vec3 hue=palette(index);
      vec4 image=sampleArt(st*1.09,index);
      vec3 panel=mix(vec3(.065,.064,.094),vec3(.99,.978,.96),paper);
      panel=mix(panel,hue,.09+.06*st.y);
      panel=mix(panel,image.rgb,image.a);
      panel=mix(panel,hue,stroke*.7);
      return mix(color,panel,alpha*(1.-smoothstep(-.009,.009,edge))*.78);
    }
    void main(){
      vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
      vec2 delta=uv-center;
      mat2 inverseShape=mat2(strain.z-strain.x,-strain.y,-strain.y,strain.z+strain.x);
      vec2 q=inverseShape*(delta*size/radius);
      float split=cluster.x;
      float bar=max(0.,finale.y/radius-1.)*smoothstep(.48,1.,finale.x);
      q.x-=clamp(q.x,-bar,bar);
      float r=length(q);
      r+=.065*(tuning.z-.5)*sin(3.*atan(q.y,q.x))*r;
      if(split>.0&&r<6.){
        vec3 field=vec3(q,r-1.);
        for(int j=0;j<6;j++){
          float theta=cluster.y+float(j)*1.04719755;
          vec2 v=q-vec2(cos(theta),sin(theta)*.946)*cluster.z*split/radius;
          float rad=max(.02,cluster.w/radius*sqrt(split));
          field=joinGlass(field,vec3(v/rad,length(v)-rad),.55*split);
        }
        q=field.xy/max(.001,length(field.xy))*max(0.,field.z+1.);
        r=max(.0,1.+field.z);
      }
      float shape=scene.w*.28+.26*sin(scene.x*3.14159);
      float box=length(max(abs(q)-vec2(.56,.42),0.))+.44;
      r=mix(r,box,shape);
      r+=.022*scene.w*sin(atan(q.y,q.x)*3.+scene.y*6.)*r;
      r+=motion.z*.018*sin(3.*atan(q.y,q.x)+flow.z*3.)*r;
      float show=scene.x,page=scene.y,spin=scene.z,swap=scene.w;
      vec3 bg=mix(vec3(.043,.043,.051),vec3(.965,.937,.898),paper);
      vec3 tint=palette(page);
      float gallery=show*motion.w;
      vec2 light=vec2(-.46,-.72)+motion.xy*.16+(center-.5)*.37;
      vec2 ray=delta/(1.+2.25*travel*(1.-show));
      vec2 parallax=vec2(.025*sin(page*3.14159),.018*cos(page*3.14159))*show;
      vec3 c=backdrop(center+ray+parallax,bg,show);
      if(gallery>.001){
        // Light sweeps across the backdrop as the camera passes each frame.
        vec2 view=delta*size/radius;
        float bank=flow.x*.135;
        view=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*view;
        vec2 pool=view+vec2(.3,.6)+motion.xy*.12;
        vec3 glow=mix(tint, tint-vec3(1.),paper);
        c+=glow*gallery*(.12+.10*swap)/(1.+dot(pool,pool)*.36);
        if(r>.98){
          for(int j=0;j<3;j++){
            c=exhibit(c,view,float(j),page,gallery*smoothstep(.095,.18,min(uv.y,1.-uv.y)));
          }
        }
      }
      // Lift code from the hero into the first exhibit as the camera approaches.
      if(travel>.01 && travel<.99 && r>1.){
        float release=sin(3.14159*travel);
        vec2 st=fract((delta*size/(1.+travel*.7)+size*.5)/vec2(990.,620.)+vec2(.0,travel*.32));
        vec3 glyph=texture2D(code,st).rgb;
        float mask=smoothstep(.24,.7,max(glyph.g,glyph.b))*exp(-2.*abs(r-1.));
        c=mix(c,mix(tint,vec3(.22,.14,.5),paper),mask*release*.76);
      }
      vec2 lamp=uv-center;
      c+=tint*(.064-.038*paper)*show*exp(-dot(lamp,lamp)*5.);
      c+=vec3(.10,.115,.16)*show*.26*exp(-abs(lamp.x+lamp.y*.45)*7.);
      vec2 cells=uv*vec2(8.,6.)+vec2(flow.z*.023,flow.z*.045);
      vec2 seed=fract(sin(floor(cells)*vec2(51.7,39.1))*5425.);
      float speck=length(fract(cells)-(.18+.64*seed));
      c+=tint*.28*(1.-smoothstep(.002,.018,speck))*show;
      // Soft contact shadow and the light focused beyond the lower lip.
      vec2 floorPt=(q+vec2(light.x*.22,-1.045))*vec2(1.8,10.);
      float foot=dot(floorPt,floorPt)+split*5.;
      c*=1.-show*.29*exp(-foot);
      c+=show*mix(tint,vec3(1.),.55)*.24*exp(-foot*3.5);
      c*=1.-.16*peak(length(q+.12*light)-1.,6.);
      c+=tint*.073*show*motion.w*exp(-r*r*.42);
      if(r<1.){
        float depth=sqrt(1.-r*r);
        float fresnel=.04+.96*pow(max(0.,1.-depth),5.);
        float rim=1.-depth;
        float bend=.765+.15*rim+.13*rim*rim-.17*smoothstep(.91,1.,r);
        bend=mix(1.,bend,tuning.x);
        float spread=.001+.009*rim*rim+.003*motion.z*rim;
        vec2 focus=center+ray*bend+parallax;
        vec3 glass=backdrop(focus,bg,show);
        glass.r=backdrop(focus+ray*spread,bg,show).r;
        glass.b=backdrop(focus-ray*spread,bg,show).b;
        vec3 blueprint=texture2D(code,fract(focus*size/vec2(990.,620.))).rgb;
        float letter=abs(glass.r-bg.r);
        if(show<1.){
          vec2 dx=vec2(1.7/size.x,0.);
          vec2 dy=vec2(0.,1.7/size.y);
          float line=abs(texture2D(poster,focus+dx).r-texture2D(poster,focus-dx).r)
                    +abs(texture2D(poster,focus+dy).r-texture2D(poster,focus-dy).r);
          glass=mix(glass,blueprint,(1.-show)*scan*smoothstep(.12,.55,letter)*.79);
          glass=mix(glass,mix(vec3(.78,.9,1.),vec3(.32,.22,.52),paper),min(1.,line)*(1.-show));
        }
        glass=mix(glass,tint,.055+.075*rim);
        glass+=tint*(.09-.055*paper)*show*depth;
        if(show>0.&&motion.w>.001){
          // Refract a separate image plane behind the glass surface.
          float angle=spin+swap*.48*depth;
          vec2 p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(q-motion.xy*.082*depth);
          p*=(.89+.46*rim)/(1.+.52*finale.z+.28*swap);
          p.x*=1.+.24*swap;
          p.y+=.13*swap*p.x;
          float i=floor(page),next=min(i+1.,2.);
          float blend=smoothstep(.29,.71,fract(page)+swap*(p.x*.36+p.y*.16));
          vec2 offset=p*(spread+.013*swap);
          // The outgoing layer passes close to the eye while the next
          // approaches from depth. Both land at unit scale at each stop.
          vec2 nearPlane=(p+offset)*(1.-.42*swap)+vec2(flow.x*.31,swap*.12);
          vec2 farPlane=(p-offset)*(1.+.58*swap)-vec2(flow.x*.53,swap*.18);
          vec4 artA=sampleArt(nearPlane,i);
          vec4 artB=sampleArt(farPlane,next);
          vec4 ink=mix(artA,artB,blend);
          if(motion.z>.08){
            vec2 smear=flow.xy*.035*motion.z;
            ink=mix(ink,mix(sampleArt(nearPlane-smear,i),sampleArt(farPlane+smear,next),blend),.25*motion.z);
          }
          float shadow=mix(sampleArt(nearPlane+light*.095,i).a,sampleArt(farPlane+light*.095,next).a,blend);
          glass*=1.-.26*shadow*show*motion.w;
          glass=mix(glass,ink.rgb,ink.a*show*motion.w*(1.-.22*swap));
        }
        vec3 normal=normalize(vec3(q,depth));
        vec3 key=normalize(vec3(light,.59));
        float reflection=max(0.,dot(normal,key));
        float opposite=max(0.,dot(normal,vec3(-key.xy,key.z)));
        float arc=dot(q,normalize(light));
        float band=arc*arc;
        glass+=vec3(.72,.87,1.)*peak(r-.923,61.)*peak(arc-.53-.18*motion.x,7.)*(.18+.21*motion.z);
        float secondary=peak(r-.81-.07*motion.z,34.);
        glass+=tint*.24*secondary*max(0.,-arc);
        glass*=1.-.31*peak(r-.94,37.)-.16*paper*rim;
        glass=mix(glass,mix(vec3(.26,.29,.36),vec3(1.),band),fresnel);
        glass+=tuning.y*vec3(.92,.95,1.)*(.27*pow(max(0.,reflection),18.)+.52*pow(max(0.,reflection),145.)+.24*pow(max(0.,opposite),42.));
        glass+=tuning.y*vec3(.94,.97,1.)*(.19+.86*band)*(peak(r-.989,145.)+.55*peak(r-.957+.024*motion.z,112.));
        glass+=mix(tint,vec3(1.),.68)*peak(r-.893,48.)*pow(max(0.,min(1.,abs(arc)/max(.001,r))),13.)*.47;
        glass+=vec3(1.,.65,.36)*.12*peak(r-.976,160.)+vec3(.28,.65,1.)*.15*peak(r-.965,130.);
        c=mix(c,glass,smoothstep(0.,1.6,(1.-r)*radius));
      }
      float edge=min(uv.y,1.-uv.y);
      c=mix(c,bg,(1.-smoothstep(.055,.15,edge))*.75*travel*(1.-show));
      float noise=fract(sin(dot(mod(gl_FragCoord.xy,257.),vec2(12.9898,78.233)))*43758.5453);
      if(tuning.w>.5){
        vec2 grid=fract(uv*size/25.);
        if(min(grid.x,grid.y)<.055)c=mix(c,tint,.65);
        if(abs(r-1.)<.013)c=vec3(1.,.35,.14);
      }
      gl_FragColor=vec4(c+(noise-.5)*.019,1.);
    }`);

    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      cleanupWebGL();
      throw new Error(log || 'Shader program linking failed');
    }
    for (const part of compiledShaders) {
      gl.detachShader(prog, part);
      gl.deleteShader(part);
    }
    compiledShaders.length = 0;

    gl.useProgram(prog);
    vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pLoc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);

    const createLinearTexture = () => {
      const texture = gl.createTexture();
      createdTextures.push(texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    };

    createLinearTexture();
    const uniforms = Object.fromEntries(
      ['size', 'center', 'radius', 'paper', 'strain', 'travel', 'cluster', 'finale', 'flow', 'motion', 'scene', 'tuning', 'scan'].map(
        (name) => [name, gl.getUniformLocation(prog, name)],
      ),
    );

    gl.activeTexture(gl.TEXTURE1);
    createLinearTexture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.uniform1i(gl.getUniformLocation(prog, 'art'), 1);

    gl.activeTexture(gl.TEXTURE2);
    createLinearTexture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, code);
    gl.uniform1i(gl.getUniformLocation(prog, 'code'), 2);

    gl.activeTexture(gl.TEXTURE0);

    draw = (x, y, r, light, update, a, b, k, t, state, interaction, frameSettings, frameGeo, floatTime) => {
      if (contextLost) return;
      const g = frameGeo || EMPTY_GEOMETRY;
      const cssWidth = frameSettings ? canvas.clientWidth : innerWidth;
      const d = cssWidth > 0 ? canvas.width / cssWidth : 1;

      gl.uniform4fv(uniforms.tuning, frameSettings || DEFAULT_TUNING);
      gl.uniform4f(uniforms.cluster, g[0], g[1], g[2] * d, g[3] * d);
      gl.uniform4f(uniforms.finale, g[4], g[5] * d, g[6], g[7]);
      gl.uniform3f(uniforms.flow, Math.sin(state[1] * Math.PI), Math.cos(state[1] * Math.PI), floatTime);
      gl.uniform1f(uniforms.scan, 1);
      gl.uniform4fv(uniforms.scene, state);
      gl.uniform4fv(uniforms.motion, interaction);

      if (update) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, base);
      }

      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform2f(uniforms.center, x, y);
      gl.uniform3f(uniforms.strain, a, b, k);
      gl.uniform1f(uniforms.travel, t);
      gl.uniform1f(uniforms.radius, r);
      gl.uniform1f(uniforms.paper, Number(light));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    disposeResources = () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      cleanupWebGL();
    };
  } else {
    const ctx = canvas.getContext('2d');
    draw = (x, y, r, light, _update, a, b, k, t, state, interaction) => {
      const px = x * canvas.width;
      const py = y * canvas.height;
      const zoom = 1 + 2.65 * t * t;

      ctx.save();
      ctx.translate(px, py);
      ctx.drawImage(base, -px * zoom, -py * zoom, canvas.width * zoom, canvas.height * zoom);
      ctx.globalAlpha = state[0];
      ctx.fillStyle = light ? '#f6efe5' : '#0b0b0d';
      ctx.fillRect(-px, -py, canvas.width, canvas.height);
      ctx.globalAlpha = 1;

      ctx.transform(k + a, b, b, k - a, 0, 0);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, FULL_CIRCLE);
      ctx.clip();

      ctx.save();
      ctx.transform(k - a, -b, -b, k + a, 0, 0);
      const mag = zoom * 1.25;
      ctx.drawImage(base, -px * mag, -py * mag, canvas.width * mag, canvas.height * mag);
      if (!t) {
        ctx.globalAlpha = 0.32;
        ctx.drawImage(code, -r, -r, r * 2, r * 2);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#b69bff40';
      ctx.fillRect(-2 * r, -2 * r, r * 4, r * 4);
      ctx.restore();

      const [show, page, angle] = state;
      ctx.globalAlpha = show;
      ctx.fillStyle = light ? '#e9e5e9' : '#262437';
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;

      if (show && interaction[3] > 0) {
        const clampedPage = Math.max(0, Math.min(ATLAS_TILE_COUNT - 1, page));
        const i = Math.floor(clampedPage);
        ctx.globalAlpha = show * interaction[3];
        ctx.rotate(-angle);
        ctx.scale(1 + zoom * 0.4, 1 + zoom * 0.4);
        ctx.drawImage(art, i * ATLAS_TILE_SIZE, 0, ATLAS_TILE_SIZE, ATLAS_TILE_SIZE, -r, -r, 2 * r, 2 * r);
        ctx.globalAlpha = show * interaction[3] * easeFn(clampedPage - i);
        ctx.drawImage(
          art,
          Math.min(ATLAS_TILE_COUNT - 1, i + 1) * ATLAS_TILE_SIZE,
          0,
          ATLAS_TILE_SIZE,
          ATLAS_TILE_SIZE,
          -r,
          -r,
          2 * r,
          2 * r,
        );
        ctx.globalAlpha = 1;
      }

      ctx.lineWidth = 8;
      ctx.strokeStyle = '#dfe6f599';
      ctx.stroke();
      ctx.restore();
    };
  }

  function render(x, y, r, light, a, b, k, t, state, interaction, quality, geo, runtime = {}) {
    const floatTime = runtime.time ?? 0;
    const lookX = runtime.lookX ?? 0;
    const inspect = Boolean(runtime.inspect);
    const settings = runtime.settings ?? null;
    const activeGeo = geo || EMPTY_GEOMETRY;

    const frame = Math.floor(floatTime * (quality < 0.9 ? 20 : 30)) + activeGeo[7];
    if (state[0] > 0 && interaction[3] > 0 && previousFrame !== frame && !contextLost) {
      previousFrame = frame;
      const startTile = quality < .9 ? Math.round(state[1]) : Math.max(0, Math.floor(state[1]));
      const endTile = quality < .9 ? startTile : Math.min(ATLAS_TILE_COUNT - 1, Math.ceil(state[1]));
      for (let i = startTile; i <= endTile; i++) {
        const tile = art.refresh(i, floatTime + activeGeo[7] * (i === 0 ? 5.88 : 1), { lookX, inspect });
        if (gl) {
          gl.activeTexture(gl.TEXTURE1);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, i * ATLAS_TILE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, tile);
          gl.activeTexture(gl.TEXTURE0);
        }
      }
    }

    const width = settings ? canvas.clientWidth : innerWidth;
    const heightCSS = settings ? canvas.clientHeight : (runtime.viewportHeight ?? innerHeight);
    if (width <= 0 || heightCSS <= 0) return;

    const d = Math.min(devicePixelRatio, width < 700 ? 1.65 : 2, MAX_TEXTURE_DIM / Math.max(width, heightCSS)) * quality;
    const w = Math.max(1, Math.round(width * d));
    const h = Math.max(1, Math.round(heightCSS * d));
    const key = `${w}x${h}:${Number(light)}`;
    const update = key !== cached;

    if (update) {
      cached = key;
      canvas.width = base.width = w;
      canvas.height = base.height = h;
      pen.fillStyle = light ? '#f6efe5' : '#0b0b0d';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = light ? '#161419' : '#f5f5f7';
      pen.font = '300px Anton, sans-serif';

      const mobile = w / h < 0.85;
      const textHeight = settings
        ? h * 0.78
        : Math.min(h * (mobile ? 0.345 : heightCSS <= 510 ? 0.345 : 0.397), w * (mobile ? 0.84 : 0.58));
      const gap = textHeight * 0.026;

      function line(text, targetWidth, top, targetHeight) {
        const metrics = pen.measureText(text);
        pen.save();
        pen.translate((w - targetWidth) / 2, top);
        pen.scale(
          targetWidth / (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight),
          targetHeight / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent),
        );
        pen.fillText(text, metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxAscent);
        pen.restore();
      }

      const start = h * (settings ? 0.5 : mobile ? 0.313 : 0.343) - textHeight / 2;
      line('PRIYANSHU', w * (mobile ? 0.91 : 0.78), start, textHeight * 0.525);
      line('TIWARI', w * (mobile ? 0.68 : 0.575), start + textHeight * 0.525 + gap, textHeight * 0.475 - gap);
    }

    draw(x, y, r * d, light, update, a, b, k, t, state, interaction, settings, activeGeo, floatTime);
  }

  return {
    render,
    isWebGL: Boolean(gl),
    dispose: disposeResources,
    source: `${createPoster.toString()}\n${projectArt.toString()}`,
  };
}

// Project each world into a tile of the shared refractive texture.
export function projectArt() {
  const atlas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  atlas.width = ATLAS_TILE_SIZE * ATLAS_TILE_COUNT;
  atlas.height = tile.width = tile.height = ATLAS_TILE_SIZE;

  const ctx = tile.getContext('2d');
  const atlasCtx = atlas.getContext('2d');
  const buildings = Array.from({ length: 49 }, (_, i) => [
    (i % 7) - 3,
    Math.floor(i / 7) - 3,
    i === 24 ? 300 : 34 + ((i * 47) % 125),
  ]);

  let currentLookX = 0;
  let currentInspect = false;

  function polygon(points, fill) {
    ctx.beginPath();
    points.forEach(([px, py], index) => {
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (currentInspect) {
      ctx.strokeStyle = '#ff643c';
      ctx.stroke();
    }
  }

  function city(t) {
    const angle = 0.75 + t * 0.17;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const project = ([x, z]) => [x * cos - z * sin, (x * sin + z * cos) * 0.54 + 78];

    const blocks = buildings.map(([x, z, h]) => {
      const corners = [[-31, -31], [31, -31], [31, 31], [-31, 31]].map(([u, v]) =>
        project([x * 68 + u, z * 68 + v]),
      );
      return { corners, h, z: project([x * 68, z * 68])[1] };
    }).sort((a, b) => a.z - b.z);

    for (const { corners, h, z } of blocks) {
      const roof = corners.map(([x, y]) => [x, y - h]);
      corners.forEach(([x, y], i) => {
        const j = (i + 1) % 4;
        const [xx, yy] = corners[j];
        if (xx > x) return;
        polygon([corners[i], corners[j], roof[j], roof[i]], yy > y ? '#6141b4' : '#ab8bfa');
        for (let f = 14; f < h; f += 19) {
          ctx.fillStyle = Math.sin(z + f + t * 2) > 0.6 ? '#fff6c8' : '#ffffff35';
          ctx.fillRect((x + xx) / 2, (y + yy) / 2 - f, 5, 6);
        }
      });
      polygon(roof, h > 200 ? '#ff6949' : '#eee5ff');
    }
  }

  function signal(t) {
    for (let j = -25; j <= 25; j++) {
      ctx.beginPath();
      for (let x = -375; x <= 375; x += 5) {
        const u = x / 375;
        const y = (180 * Math.sin(9 * u + j * 0.046 - t * 2) * Math.exp(-u * u * 3) + j * 4.6 * Math.cos(u * 5 + t)) * (1 - u * u);
        if (x === -375) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = j % 5 ? '#ff6a425c' : '#ff5735';
      ctx.lineWidth = j % 5 ? 1.7 : 3;
      ctx.stroke();
    }
  }

  function ball(x, y, r, color) {
    const gradient = ctx.createRadialGradient(x - r * 0.4, y - r * 0.52, 0, x, y, r);
    const stops = ['#fff', color, '#241439', '#060414', color];
    const offsets = [0, 0.27, 0.73, 0.93, 1];
    stops.forEach((value, i) => gradient.addColorStop(offsets[i], value));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FULL_CIRCLE);
    ctx.fill();
  }

  function orbits(t) {
    const paths = [];
    const palette = ['#77daff', '#ffa679', '#bb9cff', '#7aeaff', '#bfceff'];
    for (let j = 0; j < 5; j++) {
      const angle = 0.3 + j * 0.63 + currentLookX * 0.23;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const point = (a) => {
        const x = Math.cos(a) * 318;
        const y = Math.sin(a) * 104;
        return [cos * x - sin * y, sin * x + cos * y, Math.sin(a)];
      };
      paths.push({ point, a: t * (0.5 + j * 0.12) + j * 2, color: palette[j] });
    }

    for (const front of [false, true]) {
      if (front) ball(0, 0, 130, '#50caff');
      for (const { point, a, color } of paths) {
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const [px, py] = point(Math.PI * (i / 80 + (front ? 0 : 1)));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = front ? 3 : 2;
        ctx.strokeStyle = color;
        ctx.stroke();

        const [x, y, z] = point(a);
        if ((z >= 0) === front) ball(x, y, 24 + 10 * z, color);
      }
    }
  }

  const drawers = [city, signal, orbits];
  atlas.refresh = (index, time, state = {}) => {
    const safeIndex = Math.max(0, Math.min(drawers.length - 1, index));
    currentLookX = state.lookX ?? 0;
    currentInspect = Boolean(state.inspect);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ATLAS_TILE_SIZE, ATLAS_TILE_SIZE);
    ctx.setTransform(2 / 3, 0, 0, 2 / 3, 320, 320);
    drawers[safeIndex](time);
    atlasCtx.clearRect(safeIndex * ATLAS_TILE_SIZE, 0, ATLAS_TILE_SIZE, ATLAS_TILE_SIZE);
    atlasCtx.drawImage(tile, safeIndex * ATLAS_TILE_SIZE, 0);
    return tile;
  };

  for (let i = 0; i < ATLAS_TILE_COUNT; i++) atlas.refresh(i, 0);
  return atlas;
}
