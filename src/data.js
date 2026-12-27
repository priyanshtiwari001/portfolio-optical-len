// Single source of truth for portfolio content.
// Empty links stay disabled until the owner supplies public destinations.
export const links = {
  github: '',
  repositories: ['', '', ''],
  demos: ['', '', ''],
};

export const contact = {
  name: 'Priyanshu Tiwari',
  role: 'Senior Full Stack Engineer',
  location: 'Noida, India',
  email: 'contact.priyanshutiwari@gmail.com',
  linkedin: 'https://www.linkedin.com/in/priyanshtiwari001/',
  resumePath: 'Priyanshu-Tiwari.pdf',
};

// Preserved from original profile.js.
export const profileText = 'I build software that connects real devices to the web, from biometric kiosks to enterprise dashboards.';

export const jobs = [
  {
    company: 'WellWiz Innovation',
    role: 'Senior Software Engineer · Full Stack',
    dates: 'Dec 2025 – Present',
    railDates: 'DEC 2025 — PRESENT',
    shortRole: 'Senior Software Engineer',
    summary: 'I built a health kiosk as the sole developer, from reading biometric devices to generating reports for schools.',
    points: [
      'Connected an Electron and React interface to Node.js, Express and PostgreSQL through 10+ REST endpoints.',
      'Validated serial measurements before using the OpenAI and Anthropic APIs to generate summaries for PDF reports.',
      'Built the school dashboard, role-based access, Redis token revocation and CI/CD. Demonstrated the kiosk to school stakeholders and investors before the pilot.',
    ],
  },
  {
    company: 'HCLTech',
    role: 'Software Engineer',
    dates: 'Aug 2022 – Nov 2025',
    railDates: 'AUG 2022 — NOV 2025',
    shortRole: 'Software Engineer',
    summary: 'I led the migration of 10+ AngularJS modules to React with zero production regressions.',
    points: [
      'Used Module Federation so teams could release independently. Built 30+ shared React components across three teams with over 80% unit test coverage.',
      'Delivered 10+ enterprise portals and dashboards for Honeywell and Western Union, including server-side filtering and Excel exports for thousands of records.',
      'Implemented WebRTC video recording and playback with AWS S3 storage and role-based access through Node.js.',
    ],
  },
];

export const projects = [
  {
    id: 'atlas-city',
    name: 'Atlas City',
    subtitle: 'Explore a miniature 3D district',
    stack: 'Canvas · GeoJSON · JavaScript',
    summary: 'A flat list makes it hard to compare buildings. I projected a sample district into an interactive map with address search and height data.',
    evidence: 'Search for an address and rotate the district to inspect building heights.',
    detail: 'Buildings are sorted by depth before drawing. Rotating the map keeps the selected address in view.',
    pipeline: ['GeoJSON sample', 'Projection', 'Depth sort', 'Canvas'],
  },
  {
    id: 'signal-lab',
    name: 'Signal Lab',
    subtitle: 'Monitor browser performance',
    stack: 'Performance API · Canvas · JavaScript',
    summary: 'Averages can hide a slow frame. I built a live graph that measures rendering intervals in this browser and flags samples above a threshold.',
    evidence: 'Watch frame timings and use Test spike to inspect a simulated alert.',
    detail: 'The chart keeps a rolling window. A test spike demonstrates the alert path without deliberately slowing your device.',
    pipeline: ['Frame timing', 'Rolling samples', 'Threshold', 'Incident log'],
  },
  {
    id: 'orbit-studio',
    name: 'Orbit Studio',
    subtitle: 'Review a sample codebase',
    stack: 'JavaScript · BroadcastChannel · Local analysis',
    summary: 'Follow imports through a small repository, inspect review notes and share edits between tabs on this origin.',
    evidence: 'Edit a sample file, run Review and inspect the local rule checks.',
    detail: 'The sample review uses local rules. AI feedback is illustrative. Edited code stays as text and is never executed.',
    pipeline: ['Source files', 'Import graph', 'Rule checks', 'Review notes'],
  },
];

export const technologies = [
  { name: 'React', label: 'Interfaces', tools: 'TypeScript, React, Next.js, Redux Toolkit and Electron' },
  { name: 'Node.js', label: 'Services', tools: 'Express, REST APIs, JWT and role-based access' },
  { name: 'SQL', label: 'Data', tools: 'PostgreSQL, Sequelize, MongoDB and Redis' },
  { name: 'Cloud', label: 'Delivery', tools: 'AWS S3, CI/CD and Jest' },
  { name: 'AI', label: 'Integrations', tools: 'OpenAI and Anthropic APIs' },
  { name: 'Queues', label: 'Messaging', tools: 'RabbitMQ and Redis' },
];

export const personalProjects = [
  {
    name: 'Expense Tracker',
    description: 'I built a budgeting app with authentication and spending analytics using React, Node.js and MongoDB. Redis caches data and RabbitMQ processes email jobs asynchronously.',
  },
  {
    name: 'AuthEase',
    description: 'I built a reusable authentication service with Node.js and Express, plus React components for adding sign-in to applications.',
  },
];
