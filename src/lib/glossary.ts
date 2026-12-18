// Plain-English meanings shown next to every figure. "how" says how the workflow works the number out.
export const GLOSSARY = {
  revenue_won: {
    term: 'Revenue won',
    plain: 'The money from deals your sales team won in this period.',
    how: 'Adds up the value of every lead marked as won.',
  },
  win_rate: {
    term: 'Win rate',
    plain: 'Out of the deals that got a final yes or no, how many were a yes.',
    how: 'Won deals ÷ (won + lost). Deals still open are not counted.',
  },
  pipeline: {
    term: 'Pipeline value',
    plain: 'Money that could still come in: the value of deals that are still open.',
    how: 'Adds up the value of leads that are neither won nor lost.',
  },
  total_leads: {
    term: 'Total leads',
    plain: 'Everyone who showed interest in this period, whether or not they ended up buying.',
  },
  cost_per_lead: {
    term: 'Cost per lead',
    plain: 'How much marketing money it took, on average, to get one lead.',
    how: 'Marketing spend ÷ number of leads.',
  },
  marketing_spend: {
    term: 'Marketing spend',
    plain: 'Marketing money spent in this period.',
    how: 'Monthly spend is spread evenly across days so it fits the dates you chose.',
  },
  lead_outcomes: {
    term: 'Lead outcomes',
    plain: 'Where every lead ended up: won, lost, or still open.',
  },
  by_source: {
    term: 'Revenue by lead source',
    plain: 'Which channel the won money came from, for example Partner or Inbound.',
  },
  money_glance: {
    term: 'Money at a glance',
    plain: 'Money won, money still possible, and money spent on marketing, side by side.',
  },
  active_projects: {
    term: 'Active projects',
    plain: 'Projects that are underway right now, whether moving or stuck.',
    how: 'Projects marked In Progress or Blocked that had already started by the end of the period.',
  },
  blocked: {
    term: 'Blocked projects',
    plain: 'Active projects that are stuck until something is sorted out.',
  },
  completed: {
    term: 'Completed projects',
    plain: 'Projects that were finished in this period.',
  },
  on_time: {
    term: 'On-time completion',
    plain: 'Of the finished projects, the share delivered on or before the due date.',
    how: 'Projects with no due date are left out.',
  },
  avg_delay: {
    term: 'Average delay',
    plain: 'For projects that finished late, how many days late they were on average.',
  },
  overdue: {
    term: 'Overdue active projects',
    plain: 'Projects still being worked on that have already passed their due date. The on-time rate only looks at finished projects, so this shows what is running late right now.',
    how: 'Active projects whose due date is before the end of the period. Projects with no due date are left out.',
  },
  budget_variance: {
    term: 'Budget variance',
    plain: 'Money spent compared with the plan on finished projects. Positive means overspent, negative means savings.',
    how: 'Actual cost minus budgeted cost.',
  },
  over_budget: {
    term: 'Over-budget projects',
    plain: 'Finished projects that cost more than planned.',
  },
  state: {
    term: 'Active projects by state',
    plain: 'Of the projects underway, how many are moving and how many are stuck.',
  },
  team_load: {
    term: 'Projects by team',
    plain: 'How many projects each team has underway and how many it has finished.',
  },
  snapshot: {
    term: 'Status snapshot',
    plain: 'Project status was recorded on one day (30 June 2026). For earlier periods, active and blocked counts are therefore approximate.',
  },
  headcount: {
    term: 'Active headcount',
    plain: 'How many people work at the company at the end of the period.',
    how: 'Counted from each person’s start and leaving dates.',
  },
  headcount_dept: {
    term: 'Headcount by department',
    plain: 'Where the people work: the headcount split by department.',
  },
  new_hires: {
    term: 'New hires',
    plain: 'People who started a job in this period.',
  },
  exits: {
    term: 'Exits',
    plain: 'People who left in this period.',
  },
  attrition: {
    term: 'Attrition',
    plain: 'The share of staff who left. A higher number means more people are leaving.',
    how: 'Exits ÷ headcount the day before the period began.',
  },
  movement: {
    term: 'Headcount movement',
    plain: 'People joining compared with people leaving. Net change is joiners minus leavers.',
  },
  time_to_hire: {
    term: 'Time to hire',
    plain: 'How long hiring takes: the average days from application to first day.',
    how: 'For people who started in this period.',
  },
  offer_acceptance: {
    term: 'Offer acceptance time',
    plain: 'How long candidates take to say yes: the average days from application to accepted offer.',
  },
  hiring_speed: {
    term: 'Hiring speed',
    plain: 'The two waiting times in hiring, in days: until the person starts and until they accept the offer.',
  },
  applications: {
    term: 'Applications',
    plain: 'Job applications received in this period.',
  },
  offers_accepted: {
    term: 'Offers accepted',
    plain: 'Candidates who said yes to a job offer in this period.',
  },
  exits_by_dept: {
    term: 'Exits by department',
    plain: 'Which teams the people who left came from, next to how many people each team has.',
    how: 'Share is that department’s exits ÷ all exits. Headcount is counted at the end of the period.',
  },
  owner_load: {
    term: 'Active projects by owner',
    plain: 'How many underway projects each person is responsible for, and how many of those are stuck.',
    how: 'Owners above the average of those listed are highlighted. There is no set limit for how many is too many.',
  },
  dq_notes: {
    term: 'Data quality notes',
    plain: 'Records in the source data with a problem, such as a missing value or an impossible date. Knowing about them tells you how far to trust the totals.',
  },
  dq_warnings: {
    term: 'AI data warnings',
    plain: 'Claude’s plain-language summary of the data problems that could affect the numbers.',
  },
  findings: {
    term: 'Findings by department',
    plain: 'How many risks, suggested actions and data warnings Claude raised for each department.',
  },
  summary: {
    term: 'AI summary',
    plain: 'A short reading of the numbers written by Claude. The figures themselves are calculated by the workflow, not by the AI.',
  },
} as const;

export type GlossKey = keyof typeof GLOSSARY;
