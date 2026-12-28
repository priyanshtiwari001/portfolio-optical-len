// Each focus point is measured in the same 500-unit space as the illustration.
export const scenes = [
  ['The stack', 'Full stack engineer', 'I’m Priyanshu, based in Noida. I build the screens people use and the services that connect them to real devices.', 'Choose an icon to explore', 250,250],
  ['Interfaces', 'I build interfaces', 'I use React and TypeScript to turn complex workflows into reusable screens, from enterprise dashboards to a health kiosk.', '<Dashboard />', 420,115],
  ['Services', 'I connect systems', 'Behind each screen, I build Node.js and Express APIs that check requests and control access.', 'GET /reports', 80,207],
  ['Data', 'I organize data', 'I store records in PostgreSQL and use Redis to revoke tokens when a session ends.', 'PostgreSQL + Redis', 420,298],
  ['Delivery', 'I ship software', 'I set up CI/CD for the kiosk. At HCLTech, I used AWS S3 to store recordings for video playback.', 'test → build → deploy', 80,389],
  ['Full stack', 'One working system', 'The interface, services, data and delivery pipeline come together. Here’s how I used them in two very different roles.', 'UI  /  API  /  SQL  /  CI', 250,81],
  ['HCLTech', 'Moving to React', 'I led the migration of 10+ AngularJS modules to React with zero production regressions.', 'AngularJS → React', 92,115],
  ['HCLTech', 'Built to share', 'I built 30+ shared React components across three teams, with over 80% unit test coverage. Module Federation let teams release independently.', '30+ components  /  3 teams', 408,370],
  ['WellWiz Innovation', 'A health kiosk', 'As the sole developer, I built a kiosk that takes biometric readings and turns them into reports for schools.', 'Device → school report', 396,85],
  ['WellWiz Innovation', 'Capture a reading', 'I connected biometric devices to an Electron and React interface, then validated measurements from the serial connection.', '01  /  Serial input', 100,100],
  ['WellWiz Innovation', 'Connect the kiosk', 'I built 10+ REST endpoints with Node.js and Express to connect the kiosk to the reporting system.', '02  /  REST API', 100,201],
  ['WellWiz Innovation', 'Protect access', 'I backed the school dashboard with PostgreSQL and added role-based access and Redis token revocation.', '03  /  PostgreSQL', 100,302],
  ['WellWiz Innovation', 'Summarize results', 'I integrated OpenAI and Anthropic APIs to generate summaries from validated measurements.', '04  /  AI summary', 100,403],
  ['WellWiz Innovation', 'Deliver a report', 'I brought the readings and summary together in a PDF report and demonstrated the kiosk to school stakeholders and investors before the pilot.', '05  /  PDF output', 407,383],
  ['Beyond work', 'Still building', 'I built Expense Tracker and AuthEase to explore budgeting and authentication. I’m pursuing an MCA at Kurukshetra University and earned Azure Fundamentals.', 'Select a project or credential', 250,250],
];

export function storyPose(progress) {
  const p = Math.max(0, Math.min(scenes.length - 1, progress - 4));
  const i = Math.floor(p), a = scenes[i], b = scenes[Math.min(i+1, scenes.length-1)];
  const t = p-i, f = t*t*(3-2*t), arc = Math.sin(Math.PI*f);
  return { x:a[4]+(b[4]-a[4])*f, y:a[5]+(b[5]-a[5])*f-32*arc,
    radius: 40+arc*32+26*Math.max(0,1-p)+24*Math.max(0,p-13) };
}

export const symbols = [
  '<g fill="none" stroke="#5be1ff" stroke-width="2"><ellipse rx="20" ry="8"/><ellipse rx="20" ry="8" transform="rotate(60)"/><ellipse rx="20" ry="8" transform="rotate(-60)"/></g><circle r="4" fill="#5be1ff"/>',
  '<path d="M0 -21 18 -10V10L0 21 -18 10V-10Z" fill="#85d97c"/><text y="6">JS</text>',
  '<g stroke="#98caff" fill="#32509b" stroke-width="2"><path d="M-15 -12V12C-15 20 15 20 15 12V-12"/><ellipse cy="-12" rx="15" ry="6"/><path d="M-15 -2C-15 6 15 6 15 -2M-15 6C-15 14 15 14 15 6"/></g>',
  '<path fill="#ffb550" d="M-12 12C-25 11 -23 -6 -13 -6C-10 -22 11 -20 13 -6C25 -4 23 12 13 12Z"/><path d="M0 9V-6M-6 0 0 -6 6 0" fill="none" stroke="#242333" stroke-width="3"/>',
  '<path fill="#bb9aff" d="M-3 -20Q-2 0 17 2Q-1 4 -3 22Q-5 4 -22 2Q-6 0 -3 -20M13 -22Q14 -13 22 -12Q14 -11 13 -3Q12 -11 4 -12Q12 -13 13 -22"/>',
  '<g fill="#ff7953"><rect x="-19" y="-17" width="9" height="34" rx="2"/><rect x="-5" y="-17" width="9" height="34" rx="2"/><rect x="9" y="-17" width="9" height="34" rx="2"/></g>',
];
export function skillIcon(index) {
  return '<svg aria-hidden="true" viewBox="-24 -24 48 48">'+symbols[index]+'</svg>';
}

export function makeStoryArt(host) {
  const layers=['React · TypeScript','Node.js · Express','PostgreSQL · Redis','AWS · CI/CD'];
  const shades=['#6adfff','#a1e987','#c2a0ff','#ff996a'];
  const blocks = Array.from({length:9},(_,i)=>`<g class="module"><rect width="91" height="64" rx="8" fill="url(#surface)" stroke="#a597f7"/>
    <rect x="10" y="11" width="14" height="14" rx="4" fill="${shades[i%4]}"/>
    <path d="M31 18H75M10 36H80M10 46H56" stroke="#abafcc" stroke-width="4"/></g>`).join('');
  host.innerHTML=`<svg viewBox="0 0 500 500" aria-hidden="true">
  <defs>
    <linearGradient id="surface" x2=".85" y2="1"><stop stop-color="#454766"/><stop offset="1" stop-color="#151627"/></linearGradient>
    <linearGradient id="steel"><stop stop-color="#9298b2"/><stop offset=".22" stop-color="#fafaff"/><stop offset="1" stop-color="#9098c0"/></linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="currentColor" opacity=".24"/></pattern>
  </defs>
  <circle cx="250" cy="250" r="235" fill="url(#dots)"/>
  <g id="layers">
    <path d="M420 115 80 207 420 298 80 389" class="route"/>
    <g id="focus-icons">
      <g transform="translate(420 115)"><rect x="-26" y="-19" width="52" height="38" rx="4" fill="#182d45" stroke="#6adfff" stroke-width="2"/>
        <path d="M-20 -10H20M-13 -8V14M-8 10 0 2 6 6 17 -4" fill="none" stroke="#6adfff" stroke-width="3"/></g>
      <g transform="translate(80 207)"><path d="M-10 -12 -23 0 -10 12 M10 -12 23 0 10 12 M5 -18 -5 18" fill="none" stroke="#86d984" stroke-width="5"/></g>
      <g transform="translate(420 298)">${symbols[2]}</g>
      <g transform="translate(80 389)">${symbols[3]}</g>
    </g>
    <g id="merge-mark" transform="translate(250 81)"><path d="M-15 0 -4 10 16 -11" stroke="#78dcb1" stroke-width="6" fill="none"/></g>
    ${layers.map((label,i)=>`<g class="layer">
      <path d="M-136 -28 130 -58 136 34 -130 64Z" stroke="${shades[i]}" fill="url(#surface)"/>
      <path d="M-130 64 136 34V41L-130 71Z" fill="${shades[i]}" opacity=".6"/>
      <g transform="rotate(-6)"><g transform="translate(-96 0)">${symbols[i]}</g>
      <text x="22" y="6" font-size="18">${label}</text>
      <path d="M-67 22H95" stroke="${shades[i]}" stroke-width="3"/></g>
    </g>`).join('')}
  </g>
  <g id="migration">
    <g id="legacy"><rect x="94" y="123" width="312" height="257" rx="14" fill="url(#surface)" stroke="#ff885d"/>
    <path d="M94 154H406" stroke="#ff885d"/><text x="250" y="145">AngularJS</text></g>
    ${blocks}
    <g id="react-mark" transform="translate(250 68) scale(1.6)">${symbols[0]}</g>
    <text x="250" y="433" class="caption" id="migration-label"></text>
  </g>
  <g id="station">

    <path d="M100 100V403H407V383" class="route"/>
    <g id="machine">
      <path d="M191 406 305 382 386 413 265 447Z" fill="#697294"/><path d="M191 398 305 374 386 405 265 439Z" fill="url(#steel)"/>
      <path d="M240 253 314 253 333 401 245 415Z" fill="url(#steel)"/>
      <path d="M257 285H309V383H257Z" fill="url(#surface)"/>
      <g id="monitor"><rect x="174" y="77" width="211" height="190" rx="24" fill="url(#steel)"/>
      <rect x="183" y="87" width="192" height="164" rx="18" fill="#13192e"/>
      <path d="M201 168H229L243 143 258 199 280 116 300 183 311 168H358" fill="none" stroke="#74f1d7" stroke-width="5" id="pulse"/>
      <g id="step-code" transform="translate(279 171)">
        <text y="-7" id="screen-title"></text>
        <path d="M-58 12H58 M-58 26H30" stroke="#84e5cc" stroke-width="5"/>
      </g>
      <rect x="208" y="214" width="139" height="7" rx="3" fill="#9ca7ed"/></g>
      <path d="M175 253H383L412 286H144Z" fill="url(#steel)"/><path d="M144 286H412V296H144Z" fill="#838aaf"/>
      <rect x="263" y="267" width="54" height="9" rx="4" fill="#151627"/>
    </g>
    ${['IN','API','SQL','AI'].map((label,i)=>`<g transform="translate(100 ${100+i*101})"><circle r="31" fill="#242944" stroke="#92a4f5"/><text y="6">${label}</text></g>`).join('')}
    <g id="report"><rect width="142" height="186" rx="8" fill="#f9f4ee"/><text x="71" y="34" fill="#292c45">REPORT</text>
    <path d="M16 56H122M16 74H105M16 92H123M16 149H97" stroke="#aba8cc" stroke-width="7"/>
    <path d="M14 133 43 110 68 124 100 103 126 117" stroke="#077c78" fill="none" stroke-width="4"/></g>
  </g></svg>`;
  const find=id=>host.querySelector(id);
  const focusIcons=[...host.querySelectorAll('#focus-icons > g')];
  const plates=[...host.querySelectorAll('.layer')], cards=[...host.querySelectorAll('.module')];
  const layersGroup=find('#layers'), migration=find('#migration'), station=find('#station');
  const clamp01=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>{const a=clamp01(x);return a*a*(3-2*a)};
  function place(node,x,y,scale=1,rotation=0) {
    node.setAttribute('transform',`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`);
  }
  return p=>{
    const open=smooth(p-4), collapse=smooth(p-8), move=smooth(p-9), assemble=smooth(p-11), print=smooth(p-16);
    layersGroup.style.opacity=open*(1-move);
    if(p<10) plates.forEach((plate,i)=>{
      const y=115+i*91;
      focusIcons[i].style.opacity=(1-collapse)*(.24+.76*(1-clamp01(Math.abs(p-5-i))));
      find('#merge-mark').style.opacity=collapse;
      place(plate,250,250+(y-250)*open*(1-.55*collapse),.3+.7*open-.16*collapse);
      plate.style.opacity=.44+.56*Math.max(1-clamp01(Math.abs(p-5-i)),collapse);
    });
    migration.style.opacity=move*(1-assemble);
    if(p>9 && p<12){
      const t=smooth(p-10);
      find('#legacy').style.opacity=1-t;
      find('#react-mark').style.opacity=t;
      find('#migration-label').textContent=t<.5?'10+ modules':'30+ components';
      cards.forEach((card,i)=>{
        const phase=smooth((p-10)*1.55-i*.065);
        place(card,103+i%3*101+phase*(i%3-1)*39,164+Math.floor(i/3)*70+phase*(Math.floor(i/3)-1)*39-35*Math.sin(phase*Math.PI),1-.12*phase,phase*(i%3-1)*5);
      });
    }
    station.style.opacity=assemble*(1-smooth(p-17));
    if(p>11){
      place(find('#machine'),0,(1-assemble)*110);
      place(find('#monitor'),0,(assemble-1)*248);
      const display=smooth(p-13);
      find('#pulse').style.opacity=1-display;
      find('#step-code').style.opacity=display;
      find('#screen-title').textContent=['REST API','PostgreSQL','AI summary','PDF ready'][Math.min(3,Math.max(0,Math.round(p)-14))];
      find('#pulse').style.strokeDasharray='350';
      find('#pulse').style.strokeDashoffset=350*(1-smooth(p-12));
      place(find('#report'),255+print*50,220-print*99,.35+.65*print,-8*print);
      find('#report').style.opacity=print;
    }
  };
}
