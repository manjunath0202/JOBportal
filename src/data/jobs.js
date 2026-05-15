/**
 * @typedef {object} Job
 * @property {string} id
 * @property {string} title
 * @property {string} company
 * @property {string} location
 * @property {'Remote'|'Hybrid'|'Onsite'} mode
 * @property {'Fresher'|'0-1'|'1-3'|'3-5'} experience
 * @property {string[]} skills
 * @property {'LinkedIn'|'Naukri'|'Indeed'} source
 * @property {number} postedDaysAgo
 * @property {string} salaryRange
 * @property {string} applyUrl
 * @property {string} description
 */

const COMPANIES = [
  "Infosys",
  "TCS",
  "Wipro",
  "Accenture",
  "Capgemini",
  "Cognizant",
  "IBM India",
  "Oracle India",
  "SAP Labs India",
  "Dell Technologies",
  "Amazon India",
  "Flipkart",
  "Swiggy",
  "Razorpay",
  "PhonePe",
  "Paytm",
  "Zoho Corporation",
  "Freshworks",
  "Juspay",
  "CRED",
  "Skyline Fintech",
  "Northwind Healthtech",
  "Monsoon Analytics",
  "BlueTile Software",
  "Kaveri Mobility",
  "IndusEdge IoT",
  "Sarathi Payments",
  "Driftline AI",
  "Mysore Grid Systems",
  "CoralStack Security",
];

const TITLES = [
  "SDE Intern",
  "Graduate Engineer Trainee",
  "Junior Backend Developer",
  "Frontend Intern",
  "QA Intern",
  "Data Analyst Intern",
  "Java Developer (0-1)",
  "Python Developer (Fresher)",
  "React Developer (1-3)",
];

const LOCATIONS = [
  "Bangalore, Karnataka",
  "Hyderabad, Telangana",
  "Pune, Maharashtra",
  "Chennai, Tamil Nadu",
  "Mumbai, Maharashtra",
  "Gurgaon, Haryana",
  "Noida, Uttar Pradesh",
  "Kolkata, West Bengal",
  "Ahmedabad, Gujarat",
  "Remote (India)",
];

const SKILL_POOL = [
  "Java",
  "Python",
  "JavaScript",
  "React",
  "Spring Boot",
  "SQL",
  "AWS",
  "Docker",
  "REST APIs",
  "JUnit",
  "Selenium",
  "Pandas",
  "Excel",
  "TypeScript",
  "Node.js",
  "Git",
  "Kubernetes",
  "MongoDB",
  "PostgreSQL",
  "GraphQL",
];

const SOURCES = ["LinkedIn", "Naukri", "Indeed"];

const SALARIES = [
  "3–5 LPA",
  "6–10 LPA",
  "10–18 LPA",
  "₹15k–₹40k/month Internship",
];

const MODES = ["Remote", "Hybrid", "Onsite"];

const EXPERIENCES = ["Fresher", "0-1", "1-3", "3-5"];

function pick(arr, i) {
  return arr[i % arr.length];
}

function pickSkills(seed) {
  const out = [];
  let s = seed;
  for (let k = 0; k < 4; k++) {
    s = (s * 9301 + 49297) % 233280;
    const idx = s % SKILL_POOL.length;
    const sk = SKILL_POOL[idx];
    if (!out.includes(sk)) out.push(sk);
  }
  return out;
}

function buildDescription(company, title, location, mode) {
  return [
    `${company} is hiring for ${title} based out of ${location} (${mode}).`,
    "You will work with a mature engineering team on production systems serving Indian and global users.",
    "Expect code reviews, unit tests, and close collaboration with product and design.",
    "Campus hires and early-career professionals are welcome where the role allows.",
    "Interview process typically includes a coding round, system design or fundamentals discussion, and a culture fit conversation.",
  ].join("\n\n");
}

/** @returns {Job[]} */
function buildJobs() {
  /** @type {Job[]} */
  const jobs = [];
  for (let i = 0; i < 60; i++) {
    const company = pick(COMPANIES, i);
    const titleBase = pick(TITLES, i + 3);
    const title =
      i % 7 === 0 && !titleBase.includes("Intern")
        ? `${titleBase} — Campus ${2024 + (i % 2)}`
        : titleBase;
    const location = pick(LOCATIONS, i + 5);
    const mode = /** @type {Job['mode']} */ (pick(MODES, i + 2));
    const experience = /** @type {Job['experience']} */ (
      pick(EXPERIENCES, Math.floor(i / 4) + i)
    );
    const source = /** @type {Job['source']} */ (pick(SOURCES, i + 11));
    const postedDaysAgo = (i * 7) % 11;
    const salaryRange = pick(SALARIES, i + 7);
    const id = `job-${String(i + 1).padStart(3, "0")}`;
    const applyUrl =
      source === "LinkedIn"
        ? `https://www.linkedin.com/jobs/view/${3680000 + i}`
        : source === "Naukri"
          ? `https://www.naukri.com/job-listings-${id}`
          : `https://in.indeed.com/viewjob?jk=${`abcd${i}efgh`.slice(0, 16)}`;

    jobs.push({
      id,
      title,
      company,
      location,
      mode,
      experience,
      skills: pickSkills(i + 17),
      source,
      postedDaysAgo,
      salaryRange,
      applyUrl,
      description: buildDescription(company, title, location, mode),
    });
  }
  return jobs;
}

export const JOBS = buildJobs();
