import { scenes, storyPose, makeStoryArt, skillIcon } from './story.js';
import { contact, jobs, links, personalProjects, projects, studies, technologies } from './data.js';
import { createElement, createExperienceFragment, createExternalLink } from './dom.js';
import { mountDemo } from './demos.js';
import { createPoster } from './optics.js';
import { cameraFlight, projectCopyOpacity, scrollFollowRate, wheelStepper } from './scroll.js';

// Scroll-timeline constants (Scroll stops across Index, Work, About, Contact).
const SCROLL_STOPS = {
  index: 0,
  workStart: 1,
  about: 4,
  experience: 10,
  contact: 4 + scenes.length,
  max: 4 + scenes.length,
};
const SECTION_STOPS = [SCROLL_STOPS.index, SCROLL_STOPS.workStart, SCROLL_STOPS.about, SCROLL_STOPS.contact];
const RECRUITER_SECTION_IDS = ['r-index', 'r-work', 'r-about', 'r-contact'];
const SPRING_SUBSTEP_SECONDS = 1 / 120;
const COPY_FEEDBACK_MS = 2000;
const THEME_COLORS = { dark: '#0b0b0d', light: '#f6efe5' };

const $ = (selector) => document.querySelector(selector);
const clamp = (value) => Math.max(-1, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
const bezier = (a, b, c, d, t) => {
  const v = 1 - t;
  return v * v * v * a + 3 * v * v * t * b + 3 * v * t * t * c + t * t * t * d;
};
// Desktop-site browsers can expose a wide CSS viewport on a small touchscreen.
const touchDevice = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 1100;
document.documentElement.classList.toggle('touch-device', touchDevice);
let stableViewportHeight = document.querySelector('section').offsetHeight;
function updateDesktopSiteScale() {
  const ratio = touchDevice ? Math.max(1, Math.min(2.8, innerWidth / (innerWidth > innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)))) : 1;
  document.documentElement.classList.toggle('desktop-site-touch', ratio > 1.35);
  document.documentElement.style.setProperty('--touch-scale', String(ratio));
}
updateDesktopSiteScale();
const isMobileViewport = () => touchDevice || innerWidth <= innerHeight;
const viewportHeight = () => touchDevice ? stableViewportHeight : innerHeight;

// Cached DOM references.
const body = document.body;
const header = $('header');
const sections = [...document.querySelectorAll('section')];
const themeButton = $('#theme');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const caseDialog = $('#case');
const overviewDialog = $('#overview');
const commandsDialog = $('#commands');
const recruiterView = $('#recruiter');
const labDialog = $('#lab');
const jobDialog = $('#job');
const posterCanvas = $('#poster');
const lensButton = $('#lens');
const bubbleButton = $('#bubble');
const motionButton = $('#motion');
const tiltButton = $('#tilt');
const soundButton = $('#sound');
const skillsContainer = $('.skills');

const bioBlock = $('#about > div');
const contactSection = $('#contact');
const heroIntro = $('#intro');
const dock = $('nav');
const dockTabs = [...dock.querySelectorAll('button')];
const searchInput = $('#search');
const commandResults = $('#results');
const nextButton = $('#next');
const arrowsContainer = $('#arrows');
const meterOutput = $('#meter output');
const statsOutput = $('#stats');
const workSection = sections[1];
const workCopy = workSection.firstElementChild;
const projectHeading = $('#project');
const subtitleText = $('#subtitle');
const caseTitle = $('#title');
const caseArticle = $('#case article');
const caseDisplay = $('#case .display');
const caseCount = $('#count');
const architectureContainer = $('#architecture');
const gestureHint = $('#gesture');
const copyButton = $('#copy');

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const portraitQuery = matchMedia('(max-aspect-ratio: 1/1)');
const mobileDockQuery = matchMedia('(max-aspect-ratio:1/1), (pointer:coarse)');

// Application state.
let projectIndex = 0;
let scrollProgress = scrollY / Math.max(1, innerHeight);
let scrollVelocity = 0;
let lastFrameMs = 0;
let stage = -1;
let dirty = true;
let isLightTheme = false;
let posterRenderer = null;
let labRenderer = null;
let labFrameId = 0;
let animationId = 0;
let idleFrameTimer = 0;
let idleFrame = false;
let readingMode = false;
let savedImmersiveScroll = 0;
let cleanupDemo = null;
let fontsReady = false;
let layout = null;
let textBounds = null;
let orbitTime = 0;
let lastOrbitTime = 0;
let floatTime = 0;
const maximumQuality = touchDevice ? 0.825 : 1;
let adaptiveQuality = maximumQuality;
let slowSeconds = 0;
let fastSeconds = 0;
let lensX = 0.7;
let lensY = 0.34;
let lensDrag = null;
let paused = reducedMotion.matches;
let glidePhase = 0;
let resumeGlideAt = 0;
let resumeGlideTimer = 0;
let oldLensX = lensX;
let oldLensY = lensY;
let strainA = 0;
let strainB = 0;
let velA = 0;
let velB = 0;
let mouseX = -10000;
let mouseY = -10000;
let lookX = 0;
let lookY = 0;
let tiltX = 0;
let tiltY = 0;
let tiltOrigin = null;
let bubbleGrip = null;
let artRotation = 0;
let artRotationSpeed = 0;
let inspectZoom = 0;
let examining = false;
let holdInspectTimer = 0;
let throwX = 0;
let throwY = 0;
let suppressBubbleTap = false;
let audioContext = null;
let soundEnabled = false;
let previousStop = -1;
let copyResetTimer = 0;

let themeTransition = null;
let themeRequestId = 0;
let dialogOpeningFrames = null;
let isClosingDialog = false;
let returnScrollPosition = 0;
let dockSliding = null;
let skipDockClick = false;
let dockHoldTimer = 0;
let dockPreviewTimer = 0;
let previewOpen = false;
let previousDockScroll = scrollY;
let dockCompactTimer = 0;

const sceneGeometry = new Float32Array(8);
const labGeometry = new Float32Array(8);

function isAnyDialogOpen() {
  return $('#panel').open || labDialog.open || jobDialog.open || caseDialog.open || overviewDialog.open || commandsDialog.open;
}

function wakeLoop() {
  if (idleFrameTimer) {
    clearTimeout(idleFrameTimer);
    idleFrameTimer = 0;
  }
  if (readingMode || document.hidden || isAnyDialogOpen() || animationId) return;
  // Reset baseline so the first resumed rAF tick uses a safe step instead of
  // clamping dt to 0 when rAF's timestamp precedes performance.now().
  lastFrameMs = 0;
  animationId = requestAnimationFrame(frame);
}

// Legacy header toggle hook preserved from original app.js (#menu is not currently in index.html).
function menu(open) {
  header.classList.toggle('open', open);
}
document.addEventListener('click', (event) => {
  if (!event.target.closest('#menu')) menu(false);
});

// Hydrate portfolio sections from src/data.js (single source of truth).
function hydrateContent() {
  // Skills orbit.
  const orbit = createElement('div', { className: 'orbit' });
  technologies.forEach((tech, i) => {
    orbit.append(
      createElement('button', {
        className: 'pearl',
        type: 'button',
        'aria-pressed': String(i === 0),
        textContent: tech.name,
      }),
    );
  });
  orbit.append(createElement('strong', { textContent: 'Stack' }));
  const skillDescription = createElement('div', { className: 'skill-description', 'aria-live': 'polite' });
  skillsContainer.replaceChildren(orbit, skillDescription);

  // Quick-view project buttons.
  const quickProjectsContainer = $('#quick-projects');
  quickProjectsContainer.replaceChildren(
    ...projects.map((item, i) =>
      createElement(
        'button',
        { className: 'quick-project', type: 'button', dataset: { project: i } },
        createElement('strong', { textContent: item.name }),
        createElement('span', { textContent: `Demo · ${item.subtitle}` }),
        createElement('b', { textContent: '↗' }),
      ),
    ),
  );

  // Experience list (Recruiter view).
  $('#jobs').replaceChildren(
    ...jobs.map((job) => createElement('div', { className: 'entry' }, createExperienceFragment(job))),
  );

  // Personal projects (Quick view & Recruiter view).
  const buildPersonalNodes = () =>
    personalProjects.flatMap((item) => [
      createElement('h3', { textContent: item.name }),
      createElement('p', { textContent: item.description }),
    ]);
  $('#overview .personal div').replaceChildren(...buildPersonalNodes());
  $('#recruiter .personal').replaceChildren(
    createElement('small', { textContent: 'PERSONAL PROJECTS' }),
    ...buildPersonalNodes(),
  );

  $('#github').replaceChildren(createExternalLink('GitHub', links.github));

  $('#stack').replaceChildren(
    ...technologies.map((tech) =>
      createElement(
        'div',
        {},
        createElement('b', { textContent: tech.label }),
        createElement('p', { textContent: tech.tools }),
      ),
    ),
  );

  $('#demos').replaceChildren(
    ...projects.map((item, i) =>
      createElement(
        'div',
        { className: 'entry' },
        createElement('small', { textContent: `0${i + 1} / INTERACTIVE DEMO` }),
        createElement('h3', { textContent: item.name }),
        createElement('p', { textContent: item.summary }),
        createElement('p', { className: 'demo-evidence', textContent: `Try it: ${item.evidence}` }),
        createElement('b', { textContent: item.stack }),
        createElement(
          'div',
          { className: 'links' },
          createElement('button', {
            className: 'primary',
            type: 'button',
            dataset: { demo: i },
            textContent: `Try ${item.name} ↗`,
          }),
          createExternalLink('GitHub', links.repositories[i]),
        ),
      ),
    ),
    createElement(
      'div',
      { className: 'entry' },
      createElement('small', { textContent: '04 / THIS PORTFOLIO' }),
      createElement('h3', { textContent: 'Behind the Glass' }),
      createElement('p', {
        textContent:
          'I built the interactive lens with JavaScript, Canvas and GLSL. Tune the shader, watch live frame timing and inspect the rendering code.',
      }),
      createElement('button', {
        className: 'primary',
        type: 'button',
        dataset: { lab: '' },
        textContent: 'Open playground ↗',
      }),
    ),
  );
}

hydrateContent();

const skillPearls = [...skillsContainer.querySelectorAll('button')];
const spokes = skillPearls.map(() => {
  const line = createElement('i', { className: 'spoke', 'aria-hidden': 'true' });
  $('.orbit').prepend(line);
  return line;
});
const skillDescription = skillsContainer.querySelector('.skill-description');
skillPearls.forEach((button,i)=>{
  button.insertAdjacentHTML('afterbegin',skillIcon(i));
});

function selectSkill(index) {
  skillPearls.forEach((button, j) => button.setAttribute('aria-pressed', String(index === j)));
  spokes.forEach((line, i) => line.classList.toggle('selected', i === index));
  const tech = technologies[index];
  skillDescription.replaceChildren(
    createElement('b', { textContent: tech.label }),
    ` \u00a0 ${tech.tools}`,
  );
}
const examples = [
  'I used React in the WellWiz kiosk and migrated 10+ AngularJS modules to React at HCLTech.',
  'I connected a health kiosk to reporting services through 10+ Node.js and Express endpoints.',
  'I used PostgreSQL for kiosk data and Redis to revoke access tokens.',
  'I stored WebRTC recordings in AWS S3 at HCLTech and set up CI/CD for the WellWiz kiosk.',
  'I used OpenAI and Anthropic APIs to turn validated readings into report summaries.',
  'In Expense Tracker, RabbitMQ processes email jobs asynchronously while Redis caches data.',
];
skillPearls.forEach((button, i) => button.addEventListener('click', () => {
  selectSkill(i);
  showDetail(technologies[i].tools, examples[i]);
}));
selectSkill(0);

function showcase(change) {
  projectIndex = (projectIndex + change + projects.length) % projects.length;
  const item = projects[projectIndex];
  hidePreview();

  bubbleButton.setAttribute('aria-label', `Explore ${item.name} fullscreen`);
  projectHeading.setAttribute('aria-label', item.name);
  projectHeading.replaceChildren(
    ...[...`${item.name}.`].map((char) =>
      createElement('span', {
        'aria-hidden': 'true',
        textContent: char === ' ' ? '\u00a0' : char,
      }),
    ),
  );
  subtitleText.textContent = item.subtitle;
  caseTitle.textContent = item.name;
  const study = studies[projectIndex];
  caseArticle.replaceChildren(
    ...['problem', 'decision', 'result'].map((key) =>
      createElement('p', {}, createElement('strong', { textContent: key[0].toUpperCase() + key.slice(1) + '  ' }), study[key])),
    createElement('b', { textContent: item.stack }),
  );
  const explanation = createElement('p', { className: 'stage-note', 'aria-live': 'polite' });
  const nodes = item.pipeline.map((step, i) => {
    const button = createElement('button', { type: 'button', textContent: step });
    button.onclick = () => {
      nodes.forEach(node => node.setAttribute('aria-pressed', String(node === button)));
      explanation.textContent = study.stages[i];
    };
    return button;
  });
  nodes[0].click();
  caseCount.textContent = `INTERACTIVE DEMO  /  0${projectIndex + 1}`;
  architectureContainer.replaceChildren(
    createElement('small', { textContent: 'HOW IT WORKS' }),
    createElement(
      'div',
      { className: 'flow' },
      ...nodes,
    ),
    explanation,
    createElement(
      'div',
      { className: 'links' },
      createExternalLink('GitHub', links.repositories[projectIndex]),
      createExternalLink('Hosted demo', links.demos[projectIndex]),
    ),
  );
}

const contactLink = contactSection.querySelector('h2 a');
const contactLetters = [...contactLink.textContent].map((char) =>
  createElement('span', { textContent: char }),
);
contactLink.replaceChildren(...contactLetters);

const storyArt = createElement('div',{className:'story-art'});
const extras = createElement('div',{className:'extras'});
$('.orbit').append(storyArt,extras);
const drawStory = makeStoryArt(storyArt);
const credentials = [...personalProjects,
  {name:'MCA',description:'Kurukshetra University · 2025–2027 · In progress. I completed my BCA at Amity University in 2025.'},
  {name:'Azure',description:'Microsoft Certified Azure Fundamentals · AZ-900 · October 2025.'}];
function showDetail(title,description) {
  $('#job > div').replaceChildren(createElement('h3',{textContent:title}),createElement('p',{textContent:description}));
  jobDialog.showModal();
}
credentials.forEach(item=>{
  const button=createElement('button',{className:'glass',textContent:item.name});
  button.onclick=()=>showDetail(item.name,item.description);
  extras.append(button);
});
const storyCopy = $('#about .narration');
const storyLabel = $('#about .story-label');
const storyTitle = $('#about h2');
const storyNote = $('#about .note');
const roleButton = $('#role-detail');
const chapterButton = $('#chapters');
const chaptersList = ['Introduction', ...projects.map(item=>item.name), ...scenes.map(scene=>scene[1]), 'Contact'];
const serial = n=>String(n+1).padStart(2,'0');
chapterButton.onclick=()=>{
  $('#panel-heading').textContent='Chapters';
  const list=createElement('div',{className:'chapter-list'});
  chaptersList.forEach((title,i)=>{
    const button=createElement('button',{'aria-current':Math.round(scrollProgress)===i?'step':null},
      createElement('small',{textContent:serial(i)}),title);
    button.onclick=()=>{panel.close();scrollStop(i)};
    list.append(button);
  });
  panelContent.replaceChildren(list);
  panel.showModal();
  list.querySelector('[aria-current]')?.focus({preventScroll:true});
  list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
};
let shownScene=-1;
function chapters(time) {
  const p=scrollProgress, stop=Math.round(p), index=Math.min(scenes.length-1, Math.max(0,stop-4));
  const [label,title,copy,note]=scenes[index];
  const arrival=ease((p-3.38)/.6);
  const end=ease(p-18);
  const fade=arrival*(1-end);
  sections[2].style.visibility=fade>0?'visible':'hidden';
  if(shownScene!==index){
    shownScene=index;
    const role=index>=6 && index<=7?1:index>=8 && index<=13?0:null;
    storyLabel.textContent=label.toUpperCase()+(role===null?'  /  '+(index===14?'PERSONAL':'ENGINEERING'):'  /  '+jobs[role].railDates);
    storyTitle.replaceChildren(title,createElement('span',{textContent:'.'}));
    storyCopy.textContent=copy;
    storyNote.textContent=note;
    roleButton.hidden=role===null;
    roleButton.onclick=()=>openRole(role);
    $('#story-resume').hidden=index!==0 && index!==scenes.length-1;
  }
  const delta=p-4-index;
  const reveal=(1-ease((Math.abs(delta)-.23)/.27))*(1-ease((Math.abs(scrollVelocity)-4)/6));
  bioBlock.style.opacity=String(fade*reveal);
  bioBlock.style.transform=`translateY(${-delta*30}px)`;
  storyTitle.style.transform=`perspective(700px) rotateX(${delta*13}deg)`;
  skillsContainer.style.opacity=String(fade);
  const distance=arrival*(1-ease(p-4));
  if (distance>0 && !skillsContainer.matches(':hover,:focus-within,:active')) {
    orbitTime+=Math.min(.1,Math.max(0,time-lastOrbitTime));
  }
  lastOrbitTime=time;
  const spin=reducedMotion.matches?0:orbitTime*.065;
  skillPearls.forEach((button,i)=>{
    const angle=i*Math.PI/3+spin;
    spokes[i].style.transform=`rotate(${angle}rad) scaleX(${distance})`;
    button.style.transform=`translate(-50%,-50%) translate(${Math.cos(angle)*distance*37}cqw,${Math.sin(angle)*distance*35}cqh) scale(${.24+.76*distance})`;
    if(button.inert!==(stop!==4))button.inert=stop!==4;
    button.style.opacity=String(distance);
  });
  $('.orbit strong').style.opacity=String(distance);
  skillDescription.style.opacity=String(distance);
  extras.style.opacity=String(ease(p-17)*(1-end));
  extras.style.transform=`scale(${.2+.8*ease(p-17)*(1-end)})`;
  extras.inert=stop!==18;
  storyArt.style.opacity=String(ease(p-4)*(1-ease(p-17)));
  if(p>4 && p<18)drawStory(p);
  contactSection.style.visibility=end?'visible':'hidden';
  contactSection.style.opacity=String(end);
  contactSection.style.setProperty('--join',String(1-end));
  contactLetters.forEach((node,i)=>node.style.transform=`translateY(${Math.sin(i*.7)*(1-end)*55}px)`);
  if(stage===2)nextButton.textContent=stop===18?'Get in touch ↓':'Continue ↓';
  if(body.classList.contains('inspect'))statsOutput.textContent=`SCROLL ${p.toFixed(2)} / ${SCROLL_STOPS.max} · ${posterRenderer?.isWebGL?'WEBGL':'CANVAS'} · ${Math.round(adaptiveQuality*100)}%`;
}

// Keep scroll distances stable when the mobile address bar collapses.
const chapterHeight = () => layout?.step || innerHeight;
let flight = null;
const scrollStop = (stop) => {
  const distance = Math.abs(stop - scrollProgress);
  const animate = !reducedMotion.matches && distance > 0.01 && distance <= 1.05;
  flight = animate ? { from: scrollProgress, to: stop, start: performance.now() } : null;
  scrollTo({ top: stop * chapterHeight(), behavior: reducedMotion.matches || animate ? 'instant' : 'smooth' });
  dirty = true;
  wakeLoop();
};

function stepProject(direction) {
  scrollStop(SCROLL_STOPS.workStart + ((Math.round(scrollProgress) - 1 + direction + projects.length) % projects.length));
}

function go(sectionIndex) {
  if (readingMode) {
    document
      .getElementById(RECRUITER_SECTION_IDS[sectionIndex])
      .scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    return;
  }
  scrollStop(SECTION_STOPS[sectionIndex]);
}

function expandCaseDialog(origin) {
  hidePreview();
  returnScrollPosition = readingMode ? scrollY : scrollProgress;
  cleanupDemo = mountDemo(projectIndex, caseDisplay);
  const box = origin.getBoundingClientRect();
  const originX = box.left + box.width / 2;
  const originY = box.top + box.height / 2;

  dialogOpeningFrames = [
    { clipPath: `circle(${box.width / 2}px at ${originX}px ${originY}px)` },
    { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${originX}px ${originY}px)` },
  ];

  caseDialog.showModal();
  caseDialog.scrollTop = 0;

  if (!reducedMotion.matches && !readingMode) {
    const target = caseDisplay.getBoundingClientRect();
    const dx = originX - target.left - target.width / 2;
    const dy = originY - target.top - target.height / 2;
    caseDisplay.animate(
      [
        { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(-8deg)`, filter: 'blur(8px)' },
        { transform: 'scale(1.08)', offset: 0.78 },
        { transform: 'none', filter: 'none' },
      ],
      { duration: 860, easing: 'cubic-bezier(.22,.7,.21,1)' },
    );
    caseDialog.animate(dialogOpeningFrames, { duration: 660, easing: 'cubic-bezier(.4,0,.15,1)' });
  }
}

function collapseCaseDialog() {
  if (isClosingDialog) return;
  isClosingDialog = true;

  function finish() {
    cleanupDemo?.();
    cleanupDemo = null;
    caseDialog.close();
    scrollVelocity = 0;
    scrollTo({
      top: readingMode ? returnScrollPosition : returnScrollPosition * chapterHeight(),
      behavior: 'instant',
    });
    isClosingDialog = false;
    dirty = true;
    wakeLoop();
  }

  if (reducedMotion.matches || readingMode || !dialogOpeningFrames) {
    finish();
    return;
  }
  caseDialog.getAnimations().forEach((animation) => animation.cancel());
  caseDialog.animate(dialogOpeningFrames, {
    direction: 'reverse',
    duration: 450,
    easing: 'ease-in-out',
  }).onfinish = finish;
}

// Quick view & case study dialog bindings.
const quickButton = $('#quick');
quickButton.addEventListener('click', () => {
  menu(false);
  overviewDialog.showModal();
});
$('.close-overview').addEventListener('click', () => overviewDialog.close());
overviewDialog.addEventListener('click', (event) => {
  if (event.target === overviewDialog) overviewDialog.close();
});
document.querySelectorAll('[data-project]').forEach((el) => {
  el.addEventListener('click', () => {
    showcase(Number(el.dataset.project) - projectIndex);
    overviewDialog.close();
    expandCaseDialog($('#quick'));
  });
});
const panel = $('#panel');
const panelContent = $('#panel-content');
$('#panel .dialog-close').onclick = () => panel.close();
function openPanel(kind) {
  overviewDialog.close();
  panelContent.replaceChildren();
  const compare = kind === 'compare';
  $('#panel-heading').textContent = compare ? 'Compare projects' : 'Discuss a role';
  if (compare) {
    const grid = createElement('div', { className: 'comparison' });
    projects.forEach((item, i) => {
      const launch = createElement('button', { className: 'primary', textContent: 'Try demo ↗' });
      launch.onclick = () => {
        panel.close();
        showcase(i - projectIndex);
        expandCaseDialog(readingMode ? $('#r-work button') : quickButton);
      };
      grid.append(createElement('div', {},
        createElement('h3', { textContent: item.name }),
        createElement('p', { textContent: studies[i].responsibility }),
        createElement('b', { textContent: item.stack }),
        createElement('p', { textContent: item.pipeline.join(' → ') }), launch));
    });
    panelContent.append(grid);
  } else {
    const role = createElement('select', { 'aria-label': 'Role' },
      ...['Full Stack Engineer', 'Frontend Engineer', 'Backend Engineer'].map(textContent => createElement('option', { textContent })));
    const company = createElement('input', { placeholder: 'Company (optional)', 'aria-label': 'Company', maxlength: 90 });
    const note = createElement('textarea', { rows: 5, 'aria-label': 'Message' });
    const draft = createElement('a', { className: 'primary', textContent: 'Open email draft ↗' });
    const update = () => {
      const subject = role.value + ' opportunity' + (company.value.trim() ? ' at ' + company.value.trim() : '');
      draft.href = 'mailto:' + contact.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(note.value);
    };
    const messages = ['React and Node.js applications', 'React migrations and shared components', 'APIs and device integrations'];
    role.onchange = () => {
      note.value = 'Hi Priyanshu,\n\nYour experience with ' + messages[role.selectedIndex] + ' caught my attention. Would you be open to discussing a ' + role.value + ' position?';
      update();
    };
    company.oninput = note.oninput = update;
    role.onchange();
    panelContent.append(role, company, note, draft);
  }
  panel.showModal();
  panel.scrollTop = 0;
}
document.querySelectorAll('[data-panel]').forEach(button => button.onclick = () => openPanel(button.dataset.panel));

// Render the same demo inside a circular, non-interactive viewport.
let previewCleanup = null;
const preview = createElement('div', { className: 'live-preview', inert: true, 'aria-hidden': 'true' });
const miniature = createElement('div', { className: 'display' });
preview.append(miniature);
bubbleButton.append(preview);
function hidePreview() {
  previewCleanup?.();
  previewCleanup = null;
  preview.classList.remove('visible');
}
function showPreview() {
  if (reducedMotion.matches || paused || stage !== 1 || previewCleanup || Math.abs(scrollVelocity) > 0.1 || isAnyDialogOpen()) return;
  const dispose = mountDemo(projectIndex, miniature);
  const slider = miniature.querySelector('[type=range]');
  const editor = miniature.querySelector('textarea');
  let timer;
  if (slider || editor) {
    timer = setInterval(() => {
      if (slider) {
        slider.value = (Number(slider.value) + 2) % 360;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        const select = miniature.querySelector('select');
        select.selectedIndex = 1 - select.selectedIndex;
        select.dispatchEvent(new Event('change'));
      }
    }, slider ? 65 : 1600);
  }
  miniature.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  previewCleanup = () => { clearInterval(timer); dispose(); };
  preview.classList.add('visible');
}
bubbleButton.onpointerenter = event => { if (event.pointerType === 'mouse') showPreview(); };
bubbleButton.onpointerleave = hidePreview;
bubbleButton.onfocus = () => { if (bubbleButton.matches(':focus-visible')) showPreview(); };
bubbleButton.onblur = hidePreview;

showcase(0);

arrowsContainer.firstElementChild.addEventListener('click', () => stepProject(-1));
arrowsContainer.lastElementChild.addEventListener('click', () => stepProject(1));
$('#details').addEventListener('click', () => expandCaseDialog(bubbleButton));
$('#case button').addEventListener('click', collapseCaseDialog);
caseDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  collapseCaseDialog();
});
caseDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    collapseCaseDialog();
  }
});

copyButton.addEventListener('click', async () => {
  const address = contact.email;
  try {
    await navigator.clipboard.writeText(address);
    copyButton.textContent = 'Copied ✓';
  } catch {
    prompt('Copy email', address);
  }
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => {
    copyButton.textContent = 'Copy email';
  }, COPY_FEEDBACK_MS);
});

document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', () => go(Number(el.dataset.go)));
});

// Touch dock liquid glass indicator & scrubbing.
const dockIndicator = createElement('span', { className: 'liquid-indicator', 'aria-hidden': 'true' });
dock.prepend(dockIndicator);
const dockPreview = createElement('div', { className: 'dock-preview', 'aria-hidden': 'true', hidden: true });
dock.append(dockPreview);

function hideDockPreview() {
  clearTimeout(dockHoldTimer);
  clearTimeout(dockPreviewTimer);
  dockPreview.hidden = true;
  previewOpen = false;
}

function showDockPreview() {
  const item = projects[projectIndex];
  hideDockPreview();
  dockPreview.replaceChildren(
    createElement('strong', { textContent: item.name }),
    createElement('span', { textContent: item.subtitle }),
  );
  dockPreview.hidden = false;
  previewOpen = true;
  dockPreviewTimer = setTimeout(hideDockPreview, 3500);
}

function triggerHaptic() {
  if (!reducedMotion.matches && navigator.vibrate) navigator.vibrate(8);
}

function positionDock(left, width) {
  dockIndicator.style.width = `${width}px`;
  dockIndicator.style.transform = `translate3d(${left}px,0,0)`;
}

function syncDock() {
  dockIndicator.hidden = !mobileDockQuery.matches;
  if (!mobileDockQuery.matches) {
    hideDockPreview();
    return;
  }
  if (dockSliding) return;
  const activeTab = dockTabs.find((button) => button.classList.contains('active')) || dockTabs[0];
  positionDock(activeTab.offsetLeft, activeTab.offsetWidth);
}

function selectDockTab(tab) {
  triggerHaptic();
  go(Number(tab.dataset.go));
}

dock.addEventListener('pointerdown', (event) => {
  if (readingMode || dockSliding || !mobileDockQuery.matches || event.pointerType === 'mouse' || event.button !== 0) {
    return;
  }
  hideDockPreview();
  const tab = event.target.closest('button');
  dockSliding = { id: event.pointerId, start: event.clientX, moved: false, tab, held: false };
  dock.classList.add('pressed');
  dock.setPointerCapture(event.pointerId);
  if (tab?.dataset.go === '1') {
    dockHoldTimer = setTimeout(() => {
      if (dockSliding && !dockSliding.moved) {
        showDockPreview();
        dockSliding.held = true;
        triggerHaptic();
      }
    }, 500);
  }
});

function handleDockMove(event) {
  if (!dockSliding || event.pointerId !== dockSliding.id) return;
  if (Math.abs(event.clientX - dockSliding.start) > 5) dockSliding.moved = true;
  if (!dockSliding.moved) return;

  hideDockPreview();
  dock.classList.add('sliding');
  const rect = dock.getBoundingClientRect();
  const first = dockTabs[0];
  const last = dockTabs.at(-1);
  const width = first.offsetWidth;
  const left = Math.max(first.offsetLeft, Math.min(last.offsetLeft + last.offsetWidth - width, event.clientX - rect.left - width / 2));
  positionDock(left, width);

  if (!reducedMotion.matches && !dockSliding.held) {
    const position = Math.max(0, Math.min(3, (left - first.offsetLeft) / width));
    const segment = Math.min(2, Math.floor(position));
    scrollTo({
      top: mix(SECTION_STOPS[segment], SECTION_STOPS[segment + 1], position - segment) * chapterHeight(),
      behavior: 'instant',
    });
  }

  const stretch = Math.min(1, Math.abs(event.clientX - dockSliding.start) / 100);
  dockIndicator.style.scale = `${1 + stretch * 0.13} ${1 - stretch * 0.07}`;
}

function handleDockEnd(event) {
  if (!dockSliding || event.pointerId !== dockSliding.id) return;
  const gesture = dockSliding;
  dockSliding = null;
  clearTimeout(dockHoldTimer);
  dock.classList.remove('sliding', 'pressed');
  dockIndicator.style.scale = '';

  if (event.type === 'pointerup' && !gesture.held) {
    const tab = gesture.moved
      ? dockTabs.reduce((best, current) =>
          Math.abs(current.getBoundingClientRect().left + current.offsetWidth / 2 - event.clientX) <
          Math.abs(best.getBoundingClientRect().left + best.offsetWidth / 2 - event.clientX)
            ? current
            : best,
        )
      : gesture.tab;
    if (tab) {
      selectDockTab(tab);
      requestAnimationFrame(() => positionDock(tab.offsetLeft, tab.offsetWidth));
    }
  }

  skipDockClick = true;
  setTimeout(() => {
    skipDockClick = false;
  }, 350);
  syncDock();
}

dock.addEventListener('pointermove', handleDockMove);
dock.addEventListener('pointerup', handleDockEnd);
dock.addEventListener('pointercancel', handleDockEnd);
dock.addEventListener('lostpointercapture', handleDockEnd);
dock.addEventListener(
  'click',
  (event) => {
    if (skipDockClick && event.isTrusted && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else if (mobileDockQuery.matches && event.target.closest('button')) {
      hideDockPreview();
      triggerHaptic();
    }
  },
  true,
);

addEventListener(
  'scroll',
  () => {
    wakeLoop();
    if (readingMode || !mobileDockQuery.matches) return;
    const delta = scrollY - previousDockScroll;
    previousDockScroll = scrollY;
    if (dockSliding) return;
    hideDockPreview();
    if (Math.abs(delta) > 1) {
      dock.classList.toggle('compact', delta > 0 && scrollY > innerHeight * 0.2);
    }
    clearTimeout(dockCompactTimer);
    dockCompactTimer = setTimeout(() => dock.classList.remove('compact'), 850);
  },
  { passive: true },
);

addEventListener('resize', syncDock);
mobileDockQuery.addEventListener('change', syncDock);
requestAnimationFrame(syncDock);

// Command palette.
function toggleInspectMode() {
  body.classList.toggle('inspect');
  dirty = true;
  wakeLoop();
}

const commandActions = [
  ...['Index', 'Projects', 'Skills', 'Contact'].map((label, i) => [label, () => go(i)]),
  ...jobs.map((job, i) => [job.company + ' · Experience', () => openRole(i), [job.role, job.summary, ...job.points].join(' ')]),
  ...technologies.map((tech, i) => [tech.name + ' · ' + tech.label, () => {
    selectSkill(i);
    if (readingMode) $('#r-skills').scrollIntoView();
    else go(2);
  }, tech.tools]),
  ...personalProjects.map(item => [item.name, () => {
    overviewDialog.showModal();
    $('#overview .personal').open = true;
    $('#overview .personal').scrollIntoView();
  }, item.description]),
  ['Compare projects', () => openPanel('compare')],
  ['Draft a role enquiry', () => openPanel('enquiry'), contact.email + ' contact email'],
  ...projects.map((item, i) => [
    item.name,
    () => (readingMode ? document.querySelectorAll('[data-demo]')[i].click() : scrollStop(i + 1)),
    [item.summary, item.stack, ...item.pipeline].join(" "),
  ]),
  ['Behind the Glass', () => openLab()],
  ['Switch portfolio mode', () => setReadingMode(!readingMode)],
  ['Experience', () => (readingMode ? go(2) : scrollStop(SCROLL_STOPS.experience))],
  ['Résumé ↗', () => document.querySelector('[data-resume-link]').click()],
  ['Change theme', () => themeButton.click()],
  ['Toggle developer mode', toggleInspectMode],
];

function filterCommands() {
  commandResults.replaceChildren();
  const query = searchInput.value.trim().toLowerCase();
  for (const [label, action, keywords = ''] of commandActions) {
    const haystack = (label + ' ' + keywords).toLowerCase();
    if (!query.split(/\s+/).every(term => haystack.includes(term))) continue;
    const button = createElement('button', { type: 'button', textContent: label });
    button.addEventListener('click', () => {
      commandsDialog.close();
      // Prevent focus snapping back onto #quick during command execution from
      // accidentally reopening Quick view on keyboard activation.
      if (document.activeElement === quickButton) quickButton.blur();
      action();
    });
    commandResults.append(button);
  }
  if (!commandResults.children.length) commandResults.textContent = 'No matching commands';
}

function openCommands() {
  if (overviewDialog.open) overviewDialog.close();
  searchInput.value = '';
  filterCommands();
  commandsDialog.showModal();
  searchInput.focus();
}

$('#open-commands').addEventListener('click', openCommands);
$('#commands .close').addEventListener('click', () => commandsDialog.close());
searchInput.addEventListener('input', filterCommands);
commandsDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target === searchInput) {
    event.preventDefault();
    event.stopPropagation();
    const firstChoice = commandResults.firstElementChild;
    if (firstChoice) setTimeout(() => firstChoice.click(), 0);
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    const choices = [searchInput, ...commandResults.children];
    const nextIndex = (choices.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
    choices[nextIndex].focus();
  }
});

nextButton.addEventListener('click', () => {
  if (stage === 2) scrollStop(Math.min(SCROLL_STOPS.max, Math.round(scrollProgress) + 1));
  else go((stage + 1) % 4);
});

addEventListener('keydown', (event) => {
  if ($('#panel').open || jobDialog.open || labDialog.open) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !caseDialog.open) {
    event.preventDefault();
    if (commandsDialog.open) commandsDialog.close();
    else openCommands();
    return;
  }
  if (readingMode || commandsDialog.open || caseDialog.open || overviewDialog.open) return;
  if (event.target.matches('input,textarea,select')) return;
  if (event.key === 'Escape') menu(false);
  if (stage === 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    stepProject(event.key === 'ArrowLeft' ? -1 : 1);
  }
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) {
    event.preventDefault();
    const delta = event.key.endsWith('Up') ? -1 : 1;
    scrollStop(Math.min(SCROLL_STOPS.max, Math.max(0, Math.round(scrollProgress) + delta)));
  }
});

// Theme state & radial View Transition.
try {
  isLightTheme = localStorage.getItem('theme') === 'light';
} catch {
  // Ignore storage access errors in restricted browsing modes.
}

function applyTheme() {
  dirty = true;
  body.classList.toggle('light', isLightTheme);
  const label = `Switch to ${isLightTheme ? 'dark' : 'light'} theme`;
  themeButton.title = label;
  themeButton.setAttribute('aria-label', label);
  if (themeColorMeta) {
    themeColorMeta.content = isLightTheme ? THEME_COLORS.light : THEME_COLORS.dark;
  }
}
applyTheme();

themeButton.addEventListener('click', () => {
  isLightTheme = !isLightTheme;
  const nextTheme = isLightTheme;
  const request = ++themeRequestId;
  try {
    localStorage.setItem('theme', nextTheme ? 'light' : 'dark');
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
  if (themeTransition) themeTransition.skipTransition();

  const apply = () => {
    if (request !== themeRequestId) return;
    isLightTheme = nextTheme;
    applyTheme();
    paint(performance.now());
    wakeLoop();
  };

  if (!readingMode && !reducedMotion.matches && document.startViewTransition) {
    const source = !readingMode && scrollProgress < 0.5 ? lensButton : !readingMode && scrollProgress < 3.5 ? bubbleButton : themeButton;
    const rect = source.getBoundingClientRect();
    document.documentElement.style.setProperty('--lens-size', `${rect.width * 0.5}px`);
    document.documentElement.style.setProperty('--origin', `${rect.x + rect.width / 2}px ${rect.y + rect.height / 2}px`);
    const transition = document.startViewTransition(apply);
    themeTransition = transition;
    transition.finished.catch(() => {}).finally(() => {
      if (themeTransition === transition) themeTransition = null;
    });
  } else {
    apply();
  }
});

// Hero lens motion toggle & glide path.
try {
  paused ||= localStorage.getItem('lensPaused') === 'yes';
} catch {
  // Ignore storage access errors in restricted browsing modes.
}

function updateMotionButton() {
  motionButton.title = paused ? 'Play lens' : 'Pause lens';
  motionButton.setAttribute('aria-label', motionButton.title);
  motionButton
    .querySelector('path')
    .setAttribute('d', paused ? 'M3 1L15 8L3 15Z' : 'M3 1H6V15H3ZM10 1H13V15H10Z');
}

motionButton.addEventListener('click', () => {
  paused = !paused;
  try {
    localStorage.setItem('lensPaused', paused ? 'yes' : 'no');
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
  updateMotionButton();
  dirty = true;
  wakeLoop();
});

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) paused = true;
  dirty = true;
  updateMotionButton();
  wakeLoop();
});
updateMotionButton();

function glide(ms, dt) {
  if (!posterRenderer || paused || lensDrag || ms < resumeGlideAt || document.hidden || caseDialog.open || overviewDialog.open || scrollProgress > 0.01) {
    return;
  }
  glidePhase += Math.max(0, dt) * (Math.PI / 9) * (0.28 + 0.72 * Math.abs(Math.sin(glidePhase)));
  const blend = 1 - Math.exp(-1.85 * Math.max(0, dt));
  lensX += (0.5 + 0.22 * Math.cos(glidePhase) - lensX) * blend;
  lensY += (0.342 - 0.047 * Math.sin(2 * glidePhase + 0.5) - lensY) * blend;
  dirty = true;
}

// Lens drag handling.
lensButton.addEventListener('pointerdown', (event) => {
  if (lensDrag || event.button !== 0) return;
  clearTimeout(resumeGlideTimer);
  lensButton.setPointerCapture(event.pointerId);
  throwX = 0;
  throwY = 0;
  lensDrag = {
    time: event.timeStamp,
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    dx: event.clientX - lensX * innerWidth,
    dy: event.clientY - lensY * viewportHeight(),
    moved: false,
  };
  wakeLoop();
});

lensButton.addEventListener('pointermove', (event) => {
  if (!lensDrag || lensDrag.id !== event.pointerId) return;
  if (event.pointerType === 'touch' && !lensDrag.moved && Math.abs(event.clientY - lensDrag.y) > Math.abs(event.clientX - lensDrag.x)) {
    // Release pointer capture so vertical touch scrolling proceeds cleanly.
    if (lensButton.hasPointerCapture(event.pointerId)) {
      lensButton.releasePointerCapture(event.pointerId);
    }
    lensDrag = null;
    return;
  }
  if (Math.hypot(event.clientX - lensDrag.x, event.clientY - lensDrag.y) > 4) lensDrag.moved = true;
  const elapsed = Math.max(0.01, (event.timeStamp - lensDrag.time) / 1000);
  throwX = clamp((event.clientX - lensDrag.dx - lensX * innerWidth) / innerWidth / elapsed / 2) * 2;
  throwY = clamp((event.clientY - lensDrag.dy - lensY * viewportHeight()) / viewportHeight() / elapsed / 2) * 2;
  lensDrag.time = event.timeStamp;
  lensX = Math.min(0.94, Math.max(0.06, (event.clientX - lensDrag.dx) / innerWidth));
  lensY = Math.min(0.84, Math.max(0.15, (event.clientY - lensDrag.dy) / viewportHeight()));
  dirty = true;
  wakeLoop();
});

function endLensDrag(event) {
  if (!lensDrag || lensDrag.id !== event.pointerId) return;
  if (!lensDrag.moved && event.type === 'pointerup' && Math.abs(event.clientY - lensDrag.y) < 8) {
    go(1);
  }
  if (paused || reducedMotion.matches || event.type !== 'pointerup' || event.timeStamp - lensDrag.time > 90) {
    throwX = 0;
    throwY = 0;
  }
  lensDrag = null;
  resumeGlideAt = performance.now() + 1800;
  clearTimeout(resumeGlideTimer);
  resumeGlideTimer = setTimeout(() => {
    dirty = true;
    wakeLoop();
  }, 1820);
  wakeLoop();
}
lensButton.addEventListener('pointerup', endLensDrag);
lensButton.addEventListener('pointercancel', endLensDrag);
lensButton.addEventListener('lostpointercapture', endLensDrag);
lensButton.addEventListener('click', (event) => {
  if (event.detail === 0) go(1);
});

// Two spring components encode stretch along the motion axis and its diagonal.
function deform(dt, width, height, baseRadius, cx, cy) {
  const dx = (cx - oldLensX) * width;
  const dy = (cy - oldLensY) * height;
  oldLensX = cx;
  oldLensY = cy;

  const distance = Math.hypot(dx, dy);
  const stretch = reducedMotion.matches
    ? 0
    : (scrollProgress < 0.5 ? 0.145 : 0.085) * Math.tanh(distance / (baseRadius * Math.max(dt, 0.001) * 2.7));
  const power = stretch / (distance * distance || 1);
  const targetA = power * (dx * dx - dy * dy);
  const targetB = power * 2 * dx * dy;

  // Substeps keep damping consistent even when the frame rate drops.
  for (let left = dt; left > 0; left -= SPRING_SUBSTEP_SECONDS) {
    const step = Math.min(left, SPRING_SUBSTEP_SECONDS);
    velA += ((targetA - strainA) * 390 - 26 * velA) * step;
    velB += ((targetB - strainB) * 390 - 26 * velB) * step;
    strainA += velA * step;
    strainB += velB * step;
  }

  if (reducedMotion.matches || Math.hypot(strainA, strainB, velA / 20, velB / 20) < 0.0001) {
    strainA = 0;
    strainB = 0;
    velA = 0;
    velB = 0;
  } else {
    dirty = true;
  }
}

// Mouse look & device tilt.
addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType === 'mouse') {
      mouseX = event.clientX;
      mouseY = event.clientY;
      wakeLoop();
    }
  },
  { passive: true },
);
document.addEventListener('pointerleave', () => {
  mouseX = -10000;
  mouseY = -10000;
  wakeLoop();
});

function handleTilt(event) {
  if (event.gamma == null || event.beta == null) return;
  tiltOrigin ||= [event.gamma, event.beta];
  const dx = clamp((event.gamma - tiltOrigin[0]) / 24);
  const dy = clamp((event.beta - tiltOrigin[1]) / 24);
  const angle = ((screen.orientation?.angle || 0) * Math.PI) / 180;
  tiltX = dx * Math.cos(angle) + dy * Math.sin(angle);
  tiltY = dy * Math.cos(angle) - dx * Math.sin(angle);
  dock.style.setProperty('--tilt-light', `${50 + tiltX * 34}%`);
  dock.style.setProperty('--tilt-angle', `${125 + tiltY * 24}deg`);
  wakeLoop();
}

function stopTilt() {
  removeEventListener('deviceorientation', handleTilt);
  tiltButton.setAttribute('aria-pressed', 'false');
  tiltX = 0;
  tiltY = 0;
  tiltOrigin = null;
  dock.style.removeProperty('--tilt-light');
  dock.style.removeProperty('--tilt-angle');
}

function checkTilt() {
  tiltButton.hidden =
    !window.DeviceOrientationEvent || !navigator.maxTouchPoints || !isSecureContext || reducedMotion.matches || paused;
  if (tiltButton.hidden) stopTilt();
}

tiltButton.addEventListener('click', async () => {
  if (tiltButton.getAttribute('aria-pressed') === 'true') {
    stopTilt();
    return;
  }
  try {
    if (DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== 'granted') {
      throw new Error('Device orientation permission denied');
    }
    if (tiltButton.hidden) return;
    addEventListener('deviceorientation', handleTilt);
    tiltButton.setAttribute('aria-pressed', 'true');
  } catch {
    tiltButton.textContent = 'Tilt off';
    tiltButton.disabled = true;
  }
});
checkTilt();
motionButton.addEventListener('click', checkTilt);
reducedMotion.addEventListener('change', checkTilt);

// Change pixel budget only after sustained slow frames or sustained headroom.
function adaptQuality(dt) {
  if (document.hidden || dt <= 0) return;
  slowSeconds = dt > 0.024 ? slowSeconds + dt : Math.max(0, slowSeconds - 2 * dt);
  fastSeconds = dt < 0.018 ? fastSeconds + dt : Math.max(0, fastSeconds - 4 * dt);
  if (slowSeconds > 0.7 || fastSeconds > 6) {
    adaptiveQuality = Math.min(maximumQuality, Math.max(0.65, adaptiveQuality + (slowSeconds > 0.7 ? -0.175 : 0.175)));
    body.classList.toggle('economy', adaptiveQuality <= 0.66);
    slowSeconds = 0;
    fastSeconds = 0;
  }
}

// Work bubble horizontal rotation & hold-to-inspect gestures.
bubbleButton.addEventListener('pointerdown', (event) => {
  if (bubbleGrip || event.button !== 0) return;
  bubbleGrip = { id: event.pointerId, start: event.clientX, x: event.clientX, time: event.timeStamp, moved: false };
  bubbleButton.setPointerCapture(event.pointerId);
  artRotationSpeed = 0;
  holdInspectTimer = setTimeout(() => {
    if (bubbleGrip && !bubbleGrip.moved) {
      examining = true;
      showPreview();
      dirty = true;
      triggerHaptic();
      wakeLoop();
    }
  }, 420);
});

bubbleButton.addEventListener('pointermove', (event) => {
  if (!bubbleGrip || event.pointerId !== bubbleGrip.id) return;
  if (Math.abs(event.clientX - bubbleGrip.start) > 6) bubbleGrip.moved = true;
  if (!bubbleGrip.moved) return;
  clearTimeout(holdInspectTimer);
  const delta = ((event.clientX - bubbleGrip.x) / Math.min(innerWidth, 620)) * 5;
  artRotation += delta;
  artRotationSpeed = clamp((delta * 1000) / Math.max(8, event.timeStamp - bubbleGrip.time) / 8) * 8;
  bubbleGrip.x = event.clientX;
  bubbleGrip.time = event.timeStamp;
  dirty = true;
  wakeLoop();
});

function endBubbleDrag(event) {
  if (!bubbleGrip || event.pointerId !== bubbleGrip.id) return;
  clearTimeout(holdInspectTimer);
  suppressBubbleTap = bubbleGrip.moved || examining || event.type !== 'pointerup';
  if (event.timeStamp - bubbleGrip.time > 100 || event.type !== 'pointerup') artRotationSpeed = 0;
  bubbleGrip = null;
  examining = false;
  hidePreview();
  dirty = true;
  wakeLoop();
}
bubbleButton.addEventListener('pointerup', endBubbleDrag);
bubbleButton.addEventListener('pointercancel', endBubbleDrag);
bubbleButton.addEventListener('lostpointercapture', endBubbleDrag);
bubbleButton.addEventListener('click', (event) => {
  if (!suppressBubbleTap || event.detail === 0) expandCaseDialog(bubbleButton);
  suppressBubbleTap = false;
});
bubbleButton.addEventListener('contextmenu', (event) => event.preventDefault());

function updateInertia(dt) {
  if (!lensDrag && scrollProgress < 0.02 && Math.hypot(throwX, throwY) > 0.005) {
    const decay = Math.exp(-5.6 * dt);
    lensX += (throwX * (1 - decay)) / 5.6;
    lensY += (throwY * (1 - decay)) / 5.6;
    if (lensX < 0.13 || lensX > 0.87) throwX *= -0.42;
    if (lensY < 0.2 || lensY > 0.77) throwY *= -0.42;
    lensX = Math.min(0.87, Math.max(0.13, lensX));
    lensY = Math.min(0.77, Math.max(0.2, lensY));
    throwX *= decay;
    throwY *= decay;
    dirty = true;
  }

  if (!bubbleGrip && Math.abs(artRotationSpeed) > 0.008 && !reducedMotion.matches) {
    artRotation += artRotationSpeed * dt;
    artRotationSpeed *= Math.exp(-4.8 * dt);
    dirty = true;
  }

  const goal = examining ? 1 : 0;
  if (inspectZoom !== goal) {
    inspectZoom += (goal - inspectZoom) * (reducedMotion.matches ? 1 : 1 - Math.exp(-15 * dt));
    if (Math.abs(goal - inspectZoom) < 0.001) inspectZoom = goal;
    dirty = true;
  }
}

// Short, user-enabled glass impact sounds. No audio is initialized on load.
function playChime(pan) {
  if (!soundEnabled || audioContext?.state !== 'running') return;
  const now = audioContext.currentTime;
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner?.();
  if (panner) {
    panner.pan.value = pan;
    gain.connect(panner);
    panner.connect(audioContext.destination);
  } else {
    gain.connect(audioContext.destination);
  }
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.026, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.45);
  for (const hz of [940, 2455]) {
    const osc = audioContext.createOscillator();
    osc.frequency.value = hz;
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.47);
  }
}

soundButton.addEventListener('click', async () => {
  try {
    audioContext ||= new AudioContext();
    soundEnabled = !soundEnabled;
    if (soundEnabled) await audioContext.resume();
    else await audioContext.suspend();
    soundButton.textContent = soundEnabled ? 'Sound on' : 'Sound off';
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    playChime(0);
  } catch {
    soundEnabled = false;
    soundButton.textContent = 'Audio unavailable';
  }
});

// Measure the shared stage once per layout change.
function measureLayout() {
  const rect = (node) => node.getBoundingClientRect();
  const height = viewportHeight();
  const center = (node) => {
    const box = rect(node);
    return [(box.x + box.width / 2) / innerWidth, (box.y + box.height / 2) / height, box.width, box.height];
  };
  const orbit = center($('.orbit'));

  const contactCenter = center($('#contact h2'));
  const target = $('#contact h2 a');
  const workHeight = workCopy.offsetHeight;
  const bottom = rect($('footer')).top;
  const top = rect(header).bottom;

  layout = {
    step: Math.max(1, track.getBoundingClientRect().height / SCROLL_STOPS.max),
    orbit,
    contact: contactCenter,
    workHeight,
    top,
    bottom,
    contactWidth: target.offsetWidth,
    contactHeight: target.offsetHeight,
    painted: false,
  };
}

// Visual-only magnified copy of the hero intro clipped to the moving lens.
// Bind [data-lab] before cloning so the inert clone receives no duplicate listeners.
document.querySelectorAll('[data-lab]').forEach((button) => button.addEventListener('click', openLab));

const textGlass = createElement('div', { id: 'text-glass', 'aria-hidden': 'true', inert: true });
const textCopy = heroIntro.cloneNode(true);
textCopy.removeAttribute('id');
textCopy.classList.add('intro-copy');
textCopy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
textGlass.append(textCopy);
body.append(textGlass);

function measureTextBounds() {
  const box = heroIntro.getBoundingClientRect();
  textBounds = { x: box.left, y: box.top, w: box.width, h: box.height };
  Object.assign(textCopy.style, { width: `${box.width}px`, margin: '0', maxWidth: 'none' });
}

function clearTextGlass() {
  textGlass.style.visibility = 'hidden';
  heroIntro.style.maskImage = '';
  heroIntro.style.webkitMaskImage = '';
}

function magnifyText(cx, cy, r, amount, strainU = 0, strainV = 0, strainK = 1) {
  if (readingMode || reducedMotion.matches || amount <= 0) {
    clearTextGlass();
    return;
  }
  if (!textBounds) measureTextBounds();
  const { x, y, w, h } = textBounds;
  const rx = Math.max(1, r * 0.965 * (strainK + strainU));
  const ry = Math.max(1, r * 0.965 * (strainK - strainU));
  if (cx + rx < x || cx - rx > x + w || cy + ry < y || cy - ry > y + h) {
    clearTextGlass();
    return;
  }

  const scale = 1 + 0.34 * amount;
  // Subtle chromatic dispersion proportional to lens distortion and overlap strength.
  const dispersion = (0.7 + Math.min(1.6, Math.hypot(strainU, strainV) * 14)) * amount;
  const skewX = ((cx - (x + w / 2)) / Math.max(1, w)) * dispersion;
  const maskValue = `radial-gradient(ellipse ${rx * 1.015}px ${ry * 1.015}px at ${cx - x}px ${cy - y}px, transparent 93%, #000 100%)`;

  heroIntro.style.maskImage = maskValue;
  heroIntro.style.webkitMaskImage = maskValue;

  textGlass.style.visibility = 'visible';
  textGlass.style.clipPath = `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`;
  textCopy.style.opacity = String(1 - ease(scrollProgress / 0.34));
  textGlass.style.setProperty('--lens-x', `${cx}px`);
  textGlass.style.setProperty('--lens-y', `${cy}px`);
  textGlass.style.setProperty('--lens-rx', `${rx}px`);
  textGlass.style.setProperty('--lens-ry', `${ry}px`);
  textGlass.style.setProperty('--ca-x', `${(0.45 + skewX).toFixed(2)}px`);
  textGlass.style.setProperty('--ca-y', `${(0.2 * amount).toFixed(2)}px`);

  textCopy.style.transform = `translate3d(${cx + (x - cx) * scale}px,${cy + (y - cy) * scale}px,0) scale(${scale})`;
}

function paint(ms, throttled = false) {
  const dt = lastFrameMs > 0 ? Math.max(0, Math.min(0.12, (ms - lastFrameMs) / 1000)) : 1 / 60;
  lastFrameMs = ms;
  if (readingMode || isAnyDialogOpen()) return false;

  const h = viewportHeight();
  if (!layout) measureLayout();
  updateInertia(dt);

  const raw = Math.min(SCROLL_STOPS.max, Math.max(0, scrollY / layout.step));
  const target = reducedMotion.matches ? Math.round(raw) : raw;
  const previous = scrollProgress;

  // Cancel immediately if a swipe, resize or scroll bar takes over.
  if (flight && (reducedMotion.matches || Math.abs(raw - flight.to) > 0.004)) flight = null;
  if (flight) {
    const tick = cameraFlight(flight.from, target, (ms - flight.start) / 1000);
    scrollProgress = tick.position;
    scrollVelocity = tick.velocity;
    if (tick.done) flight = null;
  } else {
    // Exact critically damped spring. Native touch and wheel momentum stay intact.
    const omega = scrollFollowRate(target - scrollProgress, isMobileViewport());
    const decay = Math.exp(-omega * dt);
    const error = scrollProgress - target;
    const impulse = scrollVelocity + omega * error;
    scrollProgress = target + (error + impulse * dt) * decay;
    scrollVelocity = (scrollVelocity - omega * impulse * dt) * decay;
    if (reducedMotion.matches || (Math.abs(scrollProgress - target) < 0.00016 && Math.abs(scrollVelocity) < 0.005)) {
      scrollProgress = target;
      scrollVelocity = 0;
    }
  }

  if (raw === 0 && !flight) glide(ms, dt);
  const ambientActive = !paused && !reducedMotion.matches;
  if (previewCleanup && (paused || Math.abs(scrollVelocity) > 0.1)) hidePreview();
  const springSettled = scrollProgress === target && scrollVelocity === 0;
  const heroSettled = scrollProgress < 0.1 && (!ambientActive || ms < resumeGlideAt || Boolean(lensDrag));
  if (!dirty && previous === scrollProgress && springSettled && (heroSettled || scrollProgress >= 4.55 || !ambientActive)) {
    return false;
  }

  if (!throttled) adaptQuality(dt);
  dirty = false;

  const stop = Math.round(scrollProgress);
  const nextStage = stop === 0 ? 0 : stop <= 3 ? 1 : stop < SCROLL_STOPS.contact ? 2 : 3;
  if (previousStop !== stop) {
    if (previousStop >= 0) playChime(stop % 2 ? 0.42 : -0.42);
    previousStop = stop;
    meterOutput.textContent = serial(stop)+' / '+chaptersList.length;
    chapterButton.setAttribute('aria-label','Choose a chapter, now at '+chaptersList[stop]);
  }

  if (stage !== nextStage) {
    stage = nextStage;
    hidePreview();
    motionButton.hidden = nextStage !== 0 || !posterRenderer;
    sections.forEach((el, i) => {
      el.inert = i !== nextStage;
    });

    arrowsContainer.hidden = nextStage !== 1;
    nextButton.hidden = nextStage === 1;
    nextButton.textContent = ['Scroll to shift ↓', '', 'Get in touch ↓', 'Back to top ↑'][nextStage];
    dockTabs.forEach((el) => {
      const current = Number(el.dataset.go) === nextStage;
      el.classList.toggle('active', current);
      if (current) el.setAttribute('aria-current', 'location');
      else el.removeAttribute('aria-current');
    });
    syncDock();
  }

  const w = innerWidth;
  const baseRadius = Math.min(w * 0.218, h * (h < 510 ? 0.17 : 0.203));
  const mobile = portraitQuery.matches;

  const enter = ease(scrollProgress);
  const exit = ease(scrollProgress - 3);
  const page = Math.max(0, Math.min(2, scrollProgress - 1));
  const activeProject = Math.round(page);
  if (!caseDialog.open && activeProject !== projectIndex) {
    showcase(activeProject - projectIndex);
    if (mobile && !reducedMotion.matches && nextStage === 1) {
      workCopy.animate([{ opacity: 0.55, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
        { duration: 220, easing: 'ease-out' });
    }
  }

  // A single reversible path. Each half wave crosses the stage once.
  const leg = Math.floor(page);
  const legProgress = ease((page - leg - 0.025) / 0.95);
  const turn = leg + legProgress;
  const arc = Math.sin(Math.PI * turn);
  const swap = arc * arc;
  if (ambientActive) floatTime += dt;
  const drift = ambientActive ? Math.sin(floatTime * 1.35) * 0.008 : 0;

  const { top, bottom, workHeight, orbit, contact: contactCenter, contactWidth, contactHeight } = layout;
  const gap = mobile ? Math.max(12, h * 0.025) : 0;
  const space = Math.max(80, bottom - top - workHeight - gap - 48);
  const size = mobile ? Math.min(0.356 * w, space * 0.43) : Math.min(0.218 * w, 0.315 * h);
  const workMid = mobile ? (top + 16 + space * 0.5) / h : 0.485;
  const handed = leg === 1 ? -1 : 1;
  const workX = mobile
    ? 0.5 + 0.075 * arc
    : bezier(0.5 + 0.222 * handed, 0.5 + 0.19 * handed, 0.5 - 0.19 * handed, 0.5 - 0.222 * handed, legProgress);
  const workY = workMid + drift - (mobile ? 0.018 * Math.abs(arc) : 0.046 * arc);
  const pose = storyPose(scrollProgress);
  const end = ease(scrollProgress - (SCROLL_STOPS.contact-1));
  const destinationX = orbit[0]+(pose.x-250)*orbit[2]/500/w;
  const destinationY = orbit[1]+(pose.y-250)*orbit[2]/500/h;
  const pathX = mix(mix(bezier(lensX, lensX, 0.52, workX, enter), workX, enter), mix(destinationX, contactCenter[0], end), exit);
  const pathY = mix(mix(lensY, workY, enter), mix(destinationY, contactCenter[1], end), exit) - 0.055 * Math.sin(Math.PI * end);
  const spread = ease((scrollProgress - 3.47) / 0.53) * (1 - ease((scrollProgress - 4) / 0.53));
  const pearlR = orbit[2] * 0.115;
  const lateR = mix(pose.radius*orbit[2]/500, contactHeight * 0.5, end);

  sceneGeometry.set([spread + Math.sin(Math.PI*end)**2, orbitTime * 0.065, orbit[2] * 0.37, pearlR, end, contactWidth * 0.5, inspectZoom, artRotation]);

  const dx = (mouseX - pathX * w) / size;
  const dy = (mouseY - pathY * h) / size;
  const pull = ambientActive ? 1 - ease((Math.hypot(dx, dy) - 0.55) / 1.03) : 0;
  const lookBlend = 1 - Math.exp(-9 * dt);
  const targetLookX = clamp(dx * pull + tiltX);
  const targetLookY = clamp(dy * pull + tiltY);
  lookX += (targetLookX - lookX) * lookBlend;
  lookY += (targetLookY - lookY) * lookBlend;

  const show = ease((scrollProgress - 0.24) / 0.5);
  const influence = ambientActive ? enter * (1 - exit) : 0;
  const cx = pathX + (lookX * size * 0.065 * influence) / w;
  const cy = pathY + (lookY * size * 0.065 * influence) / h;
  const speed = Math.tanh(Math.abs(scrollVelocity) * 0.36);
  // Dolly towards the active artwork while banking around the next plane.
  const push = reducedMotion.matches ? 0 : Math.sin(Math.PI * page) ** 2;
  const depth = (mobile ? 0.18 : 0.52) * push + 0.055 * Math.sin(2 * Math.PI * turn);
  const arrival = Math.sin(Math.PI * enter);
  const landing = Math.sin(Math.PI * end);
  const radius =
    mix(
      mix(baseRadius, size, enter) +
        arrival * Math.min(w, h) * (mobile ? 0.22 : 0.39) +
        size * (depth + 0.009 * Math.sin(floatTime * 1.65) * influence + 0.055 * inspectZoom),
      lateR,
      exit,
    ) +
    landing * Math.min(w, h) * 0.23;

  let lensU = 0;
  let lensV = 0;
  let lensK = 1;
  if (posterRenderer) {
    deform(dt, w, h, baseRadius, cx, cy);
    lensU = strainA * (1 - exit) + 0.035 * speed * arrival + swap * (mobile ? 0.047 : -0.054);
    lensV = strainB * (1 - exit) + arc * 0.031;
    lensK = Math.sqrt(1 + lensU * lensU + lensV * lensV);
    const u = lensU;
    const v = lensV;
    const k = lensK;
    const parallaxX = lookX * influence + 0.64 * arc + drift * 14 + tiltX * (1 - enter);
    const parallaxY = lookY * influence + drift * 20 + tiltY * (1 - enter) - 0.2 * clamp(scrollVelocity);

    posterRenderer.render(
      cx,
      cy,
      radius,
      isLightTheme,
      u,
      v,
      k,
      enter,
      [show, turn, 0.2 * arc + drift * 4 + exit * 0.9, swap],
      [parallaxX, parallaxY, speed, 1 - exit],
      adaptiveQuality,
      sceneGeometry,
      { time: floatTime, lookX, viewportHeight: h, inspect: body.classList.contains('inspect') },
    );

    const transform = `translate3d(${cx * w}px,${cy * h}px,0) translate(-50%,-50%) `;
    if (scrollProgress < 0.5) {
      Object.assign(lensButton.style, {
        left: '0',
        top: '0',
        width: `${radius * 2}px`,
        height: `${radius * 2}px`,
        transform,
        opacity: String(1 - ease(scrollProgress / 0.15)),
        pointerEvents: scrollProgress < 0.14 ? 'auto' : 'none',
      });
    } else {
      const scale = radius / 100;
      bubbleButton.style.transform = `${transform}matrix(${(k + u) * scale},${v * scale},${v * scale},${(k - u) * scale},0,0)`;
    }
  }

  if (scrollProgress > 3.2 || previous > 3.2 || body.classList.contains('inspect')) chapters(floatTime);
  magnifyText(cx * w, cy * h, radius, 1 - ease(scrollProgress / 0.22), lensU, lensV, lensK);

  if (scrollProgress < 0.55) {
    heroIntro.style.opacity = String(1 - ease(scrollProgress / 0.34));
    heroIntro.inert = scrollProgress > 0.27;
    heroIntro.style.transform = 'translateX(-50%)';
  }
  if (scrollProgress > 0.45 && scrollProgress < 3.6) {
    const strength = reducedMotion.matches ? 0 : 1 - ease(Math.abs(page - activeProject) / 0.5);
    const pullX = (cx - 0.5 + lookX * 0.35) * strength;
    projectHeading.style.translate = `${mobile ? 0 : pullX * 16}px ${drift * (mobile ? 240 : 440)}px`;
  }

  const stillMoving =
    Boolean(flight) ||
    dirty ||
    scrollProgress !== target ||
    Math.abs(scrollVelocity) >= 0.005 ||
    Math.hypot(throwX, throwY) > 0.005 ||
    Math.abs(artRotationSpeed) > 0.008 ||
    inspectZoom !== (examining ? 1 : 0) ||
    Math.hypot(targetLookX - lookX, targetLookY - lookY) > 0.001 ||
    (ambientActive && scrollProgress < 4.55) ||
    (!ambientActive && ms < resumeGlideAt);

  if (previous === scrollProgress && sections[0].style.visibility && layout.painted) {
    return stillMoving;
  }

  layout.painted = true;
  posterCanvas.style.opacity = '1';
  sections[0].style.visibility = scrollProgress < 0.5 ? 'visible' : 'hidden';
  workSection.style.visibility = scrollProgress > 0.39 && scrollProgress < 3.62 ? 'visible' : 'hidden';
  workSection.classList.toggle('right', activeProject === 1);

  const delta = scrollProgress - 1 - activeProject;
  const crossing = ease((Math.abs(delta) - 0.13) / 0.36);
  const alpha = projectCopyOpacity(scrollProgress, activeProject) * (mobile ? 1 : 1 - crossing);
  workCopy.style.opacity = String(alpha);
  workCopy.style.top = mobile ? `${workMid * h + size + gap + workHeight / 2}px` : '50%';
  gestureHint.style.opacity = String(alpha * 0.72);
  gestureHint.style.top = `${mobile ? workMid * h + size + gap + workHeight + 9 : workMid * h + size + 17}px`;
  gestureHint.style.left = `${mobile ? 50 : activeProject === 1 ? 27.8 : 72.2}%`;
  const bank = reducedMotion.matches ? 0 : Math.tanh(scrollVelocity * 0.46);
  const face = activeProject === 1 ? -1 : 1;
  projectHeading.style.transformOrigin = mobile ? 'center' : 'left center';
  projectHeading.style.transform = `perspective(850px) rotateY(${mobile ? 0 : bank * face * 16}deg) skewX(${bank * -3}deg) scaleY(${1 + speed * .095})`;
  workCopy.style.setProperty('--gallery-accent', ['#b39aff', '#ff7959', '#66d5ff'][activeProject]);

  for (const [i, glyph] of [...projectHeading.children].entries()) {
    glyph.style.transform = `translateY(${(1 - alpha) * Math.sin(i * 0.68) * (mobile ? 10 : 22)}px)`;
  }
  workCopy.style.transform = `translateY(-50%) translateY(${-delta * (mobile ? 1 : 5)}vh)`;
  workCopy.inert = alpha < 0.12;
  return true;
}

// Native touch momentum and snap stops keep vertical swipes compositor-driven.
const track = createElement('div', { className: 'snap-track', 'aria-hidden': 'true' });
for (let i = 0; i <= SCROLL_STOPS.max; i++) {
  const marker = createElement('i');
  marker.style.top = (100 * i / SCROLL_STOPS.max) + '%';
  track.append(marker);
}
$('main').append(track);
$('main').style.setProperty('--stops', SCROLL_STOPS.max);
const wheelStep = wheelStepper();
addEventListener('wheel', event => {
  if (readingMode || isAnyDialogOpen() || dockSliding || event.ctrlKey || event.metaKey ||
      Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !event.cancelable) return;
  event.preventDefault();
  const direction = wheelStep(event.deltaY * (event.deltaMode ? 40 : 1), event.timeStamp);
  if (direction) scrollStop(Math.max(0, Math.min(SCROLL_STOPS.max, Math.round(scrollY / chapterHeight()) + direction)));
}, { passive: false });

function frame(ms) {
  animationId = 0;
  if (document.hidden || readingMode) return;
  const shouldContinue = paint(ms, idleFrame);
  idleFrame = false;
  if (shouldContinue && !readingMode && !document.hidden && !isAnyDialogOpen()) {
    const settled = layout && Math.abs(scrollY / layout.step - scrollProgress) < 0.00016;
    if (!flight && touchDevice && settled && !dirty && !lensDrag && !bubbleGrip && !examining) {
      // Keep ambient glass moving at a lower rate on touch devices. Any input
      // cancels this timer through wakeLoop, restoring full-rate interaction.
      idleFrameTimer = setTimeout(() => {
        idleFrameTimer = 0;
        idleFrame = true;
        animationId = requestAnimationFrame(frame);
      }, 16);
    } else {
      animationId = requestAnimationFrame(frame);
    }
  }
}

let lastLayoutWidth = innerWidth;
let lastLayoutHeight = viewportHeight();
addEventListener('resize', () => {
  updateDesktopSiteScale();
  if (touchDevice && !readingMode) stableViewportHeight = document.querySelector('section').offsetHeight || stableViewportHeight;
  const height = viewportHeight();
  // Mobile browser chrome changes the visual viewport while scrolling.
  if (touchDevice && innerWidth === lastLayoutWidth && Math.abs(height - lastLayoutHeight) < 2) {
    wakeLoop();
    return;
  }
  lastLayoutWidth = innerWidth;
  lastLayoutHeight = height;
  layout = null;
  textBounds = null;
  dirty = true;
  wakeLoop();
});
document.fonts.ready.then(() => {
  textBounds = null;
  wakeLoop();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    dirty = true;
    wakeLoop();
  }
});
for (const dialogEl of [caseDialog, overviewDialog, commandsDialog, jobDialog, labDialog, $('#panel')]) {
  dialogEl.addEventListener('close', () => {
    dirty = true;
    wakeLoop();
  });
}
for (const eventName of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
  skillsContainer.addEventListener(eventName, wakeLoop);
}

// Recruiter view bindings.
function syncReadingHeaderHeight() {
  if (readingMode) {
    document.documentElement.style.setProperty('--reading-header-height', `${header.offsetHeight}px`);
  }
}
if ('ResizeObserver' in window) new ResizeObserver(syncReadingHeaderHeight).observe(header);

document.querySelectorAll('[data-jump]').forEach((button) => {
  button.addEventListener('click', () => {
    document
      .getElementById(button.dataset.jump)
      .scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
});
document.querySelectorAll('[data-demo]').forEach((button) => {
  button.addEventListener('click', () => {
    showcase(Number(button.dataset.demo) - projectIndex);
    expandCaseDialog(button);
  });
});

function setReadingMode(value, updateHash = true) {
  if (value === readingMode) return;
  clearTextGlass();
  if (value) savedImmersiveScroll = scrollY;
  hidePreview();
  flight = null;
  readingMode = value;
  cancelAnimationFrame(animationId);
  clearTimeout(idleFrameTimer);
  idleFrameTimer = 0;
  idleFrame = false;
  animationId = 0;

  body.classList.toggle('reading', readingMode);
  recruiterView.hidden = !readingMode;
  if (readingMode) syncReadingHeaderHeight();
  else if (touchDevice) stableViewportHeight = document.querySelector('section').offsetHeight || stableViewportHeight;
  $('#immersive-mode').setAttribute('aria-pressed', String(!readingMode));
  $('#recruiter-mode').setAttribute('aria-pressed', String(readingMode));
  if (updateHash) {
    history.replaceState(null, '', `${location.pathname}${location.search}${readingMode ? '#recruiter' : '#immersive'}`);
  }
  scrollTo({ top: readingMode ? 0 : savedImmersiveScroll, behavior: 'instant' });
  layout = null;
  dirty = true;

  if (!readingMode) {
    textBounds = null;
    if (!posterRenderer && fontsReady) startLens();
    syncDock();
    lastFrameMs = 0;
    paint(performance.now());
    wakeLoop();
  }
}

$('#recruiter-mode').addEventListener('click', () => setReadingMode(true));
$('#immersive-mode').addEventListener('click', () => setReadingMode(false));
addEventListener('hashchange', () => setReadingMode(location.hash === '#recruiter', false));

function openRole(i) {
  $('#job > div').replaceChildren(createExperienceFragment(jobs[i]));
  jobDialog.showModal();
  jobDialog.scrollTop = 0;
}
$('#job button').addEventListener('click', () => jobDialog.close());

// Behind the Glass shader playground.
const labControls = [...labDialog.querySelectorAll('#controls input')];
const labRangeInputs = labControls.filter((input) => input.type === 'range');
const labWireframeInput = labControls.find((input) => input.type === 'checkbox');
const labSourcePre = $('#lab pre');
const labFpsOutput = $('#fps');
const labCanvas = $('#sample');

$('#reset-lab').addEventListener('click', () => {
  for (const input of labRangeInputs) input.value = input.defaultValue;
  if (labWireframeInput) labWireframeInput.checked = false;
});
$('#lab button').addEventListener('click', () => labDialog.close());
labDialog.addEventListener('close', () => {
  cancelAnimationFrame(labFrameId);
  labFrameId = 0;
});

function openLab() {
  if (overviewDialog.open) overviewDialog.close();
  cancelAnimationFrame(labFrameId);
  labDialog.showModal();
  labDialog.scrollTop = 0;

  if (!labRenderer) {
    try {
      labRenderer = createPoster(labCanvas, {
        ease,
        onContextLost: () => {
          labFpsOutput.textContent = 'WebGL context lost — waiting to restore';
        },
        onContextRestored: () => {
          labRenderer?.dispose();
          labRenderer = null;
          if (labDialog.open) openLab();
        },
      });
    } catch (error) {
      console.warn('Unable to initialize Behind the Glass renderer:', error);
      labFpsOutput.textContent = 'Preview unavailable in this browser context.';
      return;
    }
  }

  labSourcePre.textContent = labRenderer.source;

  let fpsWindowStart = performance.now();
  let lastLabFrame = fpsWindowStart;
  let frameCount = 0;
  let angle = 0;
  let velocity = 0;
  const settings = [1, 1, 0.5, 0];

  function renderLab(now) {
    if (!labDialog.open) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastLabFrame) / 1000));
    lastLabFrame = now;

    const refraction = Number(labRangeInputs[0].value);
    const reflections = Number(labRangeInputs[1].value);
    const tension = Number(labRangeInputs[2].value);
    const damping = Number(labRangeInputs[3].value);
    const goal = reducedMotion.matches ? 0 : Math.sin(now * 0.0021);
    velocity += ((goal - angle) * 45 - velocity * damping) * dt;
    angle += velocity * dt;

    const stretch = (0.065 + velocity * 0.045) * (0.5 - tension) * 2;
    const k = Math.sqrt(1 + stretch * stretch);
    settings[0] = refraction;
    settings[1] = reflections;
    settings[2] = tension;
    settings[3] = Number(labWireframeInput?.checked);

    labRenderer.render(
      0.5 + 0.21 * angle,
      0.49,
      labCanvas.clientHeight * 0.36,
      isLightTheme,
      stretch,
      0,
      k,
      0,
      [0, 0, 0, 0],
      [angle, 0, 0, 1],
      1,
      labGeometry,
      { time: floatTime, lookX: 0, inspect: false, settings },
    );

    if (++frameCount && now - fpsWindowStart > 500) {
      const backend = labRenderer.isWebGL ? 'WebGL · GLSL' : 'Canvas 2D fallback';
      const fps = Math.round((frameCount * 1000) / (now - fpsWindowStart));
      labFpsOutput.textContent = `${backend}  /  ${fps} fps  /  ${labCanvas.width} × ${labCanvas.height}`;
      fpsWindowStart = now;
      frameCount = 0;
    }

    labFrameId = requestAnimationFrame(renderLab);
  }

  renderLab(fpsWindowStart);
}

function startLens() {
  try {
    posterRenderer = createPoster(posterCanvas, {
      ease,
      onContextLost: () => {
        dirty = true;
      },
      onContextRestored: () => {
        posterRenderer?.dispose();
        posterRenderer = null;
        startLens();
      },
    });
    if (posterRenderer.isWebGL) body.classList.add('fluid');
    else body.classList.remove('fluid');
    paint(performance.now());
    body.classList.add('optical');
  } catch (error) {
    console.warn('Unable to initialize optical poster:', error);
    posterCanvas.hidden = true;
    lensButton.hidden = true;
  }
}

async function boot() {
  const startup = $('#startup');
  if (location.hash === '#recruiter') {
    setReadingMode(true, false);
    startup?.remove();
  }
  try {
    await Promise.all([document.fonts.load('300px Anton'), document.fonts.load('16px Geist')]);
  } catch {
    // Proceed with fallback system fonts if custom font loading fails.
  } finally {
    fontsReady = true;
  }

  if (!readingMode && !posterRenderer) startLens();
  wakeLoop();
  if (!startup) return;
  startup.classList.add('done');
  setTimeout(() => startup.remove(), 500);
}

boot();
