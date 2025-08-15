import React, { useMemo, useState, useEffect } from "react";

// 🇺🇸 USCIS Civics Flashcards – Texas (Light/Dark + Mastered Fix)
// Single-file React app with Tailwind classes.
// New in this version:
// - ✅ "Correct" inflation fixed by tracking per-question "mastered" (counts once max)
// - 🌓 Light/Dark mode toggle; persistent
// - 🎯 Card keeps contrast in both modes; background stays muted
// - 🧰 Settings panel hidden by default; toggleable
// - 🧩 Easy-to-edit CONFIG for title/subtitle/labels

// ————— App Config (easy to customize) —————
const CONFIG = {
  title: "USCIS Civics Flashcards – Texas Ready",
  subtitle:
    "100 official civics questions with smart repetition. Click the card to flip. 👍 = show less, 👎 = show more.",
  showDynamicOnlyLabel: {
    on: "Showing: TX & current-only",
    off: "Showing: All 100",
  },
  knownPrefix: "Known:",
  tips:
    "Tip: Click the card to flip between question and answer. Use 👍/👎 to teach the trainer which ones to repeat more often.",
};

// ————— Utilities —————
const STORAGE_KEY = "uscis100_flashcards_v3";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function saveState(obj) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

// Weighted choice: each card has a weight ∈ [0.2, 6]. Higher = more frequent.
function weightedPick(items) {
  const total = items.reduce((s, it) => s + (it.weight ?? 1), 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= (it.weight ?? 1);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

// Clamp helper
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ————— Dynamic/current fields (prefilled as of Aug 12, 2025, America/Chicago) —————
const defaultOfficials = {
  president: "Donald J. Trump",
  vicePresident: "JD Vance",
  speaker: "Mike Johnson",
  chiefJustice: "John Roberts",
  texasGovernor: "Greg Abbott",
  texasCapital: "Austin",
  texasSenator1: "Ted Cruz",
  texasSenator2: "John Cornyn",
  texasHouseRep: "(Set your U.S. Representative)",
};

// ————— Source of truth: the 100 questions (from USCIS PDF) —————
const BASE_QUESTIONS = [
  { id: 1, q: "What is the supreme law of the land?", a: "the Constitution" },
  { id: 2, q: "What does the Constitution do?", a: ["sets up the the government", "defines the government", "protects basic rights of Americans"].join("\n") },
  { id: 3, q: "The idea of self‑government is in the first three words of the Constitution. What are these words?", a: "We the People" },
  { id: 4, q: "What is an amendment?", a: ["a change (to the Constitution)", "an addition (to the Constitution)"].join("\n") },
  { id: 5, q: "What do we call the first ten amendments to the Constitution?", a: "the Bill of Rights" },
  { id: 6, q: "What is one right or freedom from the First Amendment?", a: ["speech","religion","assembly","press","petition the government"].join("\n") },
  { id: 7, q: "How many amendments does the Constitution have?", a: "twenty‑seven (27)" },
  { id: 8, q: "What did the Declaration of Independence do?", a: ["announced our independence (from Great Britain)","declared our independence (from Great Britain)","said that the United States is free (from Great Britain)"].join("\n") },
  { id: 9, q: "What are two rights in the Declaration of Independence?", a: ["life","liberty","pursuit of happiness"].join("\n") },
  { id: 10, q: "What is freedom of religion?", a: "You can practice any religion, or not practice a religion." },
  { id: 11, q: "What is the economic system in the United States?", a: ["capitalist economy","market economy"].join("\n") },
  { id: 12, q: "What is the \"rule of law\"?", a: ["Everyone must follow the law.","Leaders must obey the law.","Government must obey the law.","No one is above the law."].join("\n") },
  { id: 13, q: "Name one branch or part of the government.", a: ["Congress (legislative)","President (executive)","the courts (judicial)"].join("\n") },
  { id: 14, q: "What stops one branch of government from becoming too powerful?", a: ["checks and balances","separation of powers"].join("\n") },
  { id: 15, q: "Who is in charge of the executive branch?", a: "the President" },
  { id: 16, q: "Who makes federal laws?", a: ["Congress","Senate and House (of Representatives)","(U.S. or national) legislature"].join("\n") },
  { id: 17, q: "What are the two parts of the U.S. Congress?", a: "the Senate and House (of Representatives)" },
  { id: 18, q: "How many U.S. Senators are there?", a: "one hundred (100)" },
  { id: 19, q: "We elect a U.S. Senator for how many years?", a: "six (6)" },
  { id: 20, q: "Who is one of your state's U.S. Senators now? (Texas)", a: (s) => `${s.texasSenator1}\n${s.texasSenator2}` },
  { id: 21, q: "The House of Representatives has how many voting members?", a: "four hundred thirty‑five (435)" },
  { id: 22, q: "We elect a U.S. Representative for how many years?", a: "two (2)" },
  { id: 23, q: "Name your U.S. Representative (use your district)", a: (s) => s.texasHouseRep },
  { id: 24, q: "Who does a U.S. Senator represent?", a: "all people of the state" },
  { id: 25, q: "Why do some states have more Representatives than other states?", a: ["(because of) the state's population","(because) they have more people","(because) some states have more people"].join("\n") },
  { id: 26, q: "We elect a President for how many years?", a: "four (4)" },
  { id: 27, q: "In what month do we vote for President?", a: "November" },
  { id: 28, q: "What is the name of the President of the United States now?", a: (s) => s.president },
  { id: 29, q: "What is the name of the Vice President of the United States now?", a: (s) => s.vicePresident },
  { id: 30, q: "If the President can no longer serve, who becomes President?", a: "the Vice President" },
  { id: 31, q: "If both the President and the Vice President can no longer serve, who becomes President?", a: "the Speaker of the House" },
  { id: 32, q: "Who is the Commander in Chief of the military?", a: "the President" },
  { id: 33, q: "Who signs bills to become laws?", a: "the President" },
  { id: 34, q: "Who vetoes bills?", a: "the President" },
  { id: 35, q: "What does the President's Cabinet do?", a: "advises the President" },
  { id: 36, q: "What are two Cabinet-level positions?", a: [
      "Secretary of Agriculture","Secretary of Commerce","Secretary of Defense","Secretary of Education","Secretary of Energy","Secretary of Health and Human Services","Secretary of Homeland Security","Secretary of Housing and Urban Development","Secretary of the Interior","Secretary of Labor","Secretary of State","Secretary of Transportation","Secretary of the Treasury","Secretary of Veterans Affairs","Attorney General","Vice President"
    ].join("\n") },
  { id: 37, q: "What does the judicial branch do?", a: ["reviews laws","explains laws","resolves disputes (disagreements)","decides if a law goes against the Constitution"].join("\n") },
  { id: 38, q: "What is the highest court in the United States?", a: "the Supreme Court" },
  { id: 39, q: "How many justices are on the Supreme Court?", a: () => "nine (9)" },
  { id: 40, q: "Who is the Chief Justice of the United States now?", a: (s) => s.chiefJustice },
  { id: 41, q: "Under our Constitution, some powers belong to the federal government. What is one power of the federal government?", a: ["to print money","to declare war","to create an army","to make treaties"].join("\n") },
  { id: 42, q: "Under our Constitution, some powers belong to the states. What is one power of the states?", a: ["provide schooling and education","provide protection (police)","provide safety (fire departments)","give a driver's license","approve zoning and land use"].join("\n") },
  { id: 43, q: "Who is the Governor of your state now? (Texas)", a: (s) => s.texasGovernor },
  { id: 44, q: "What is the capital of your state? (Texas)", a: (s) => s.texasCapital },
  { id: 45, q: "What are the two major political parties in the United States?", a: "Democratic and Republican" },
  { id: 46, q: "What is the political party of the President now?", a: () => "Republican" },
  { id: 47, q: "What is the name of the Speaker of the House of Representatives now?", a: (s) => s.speaker },
  { id: 48, q: "There are four amendments to the Constitution about who can vote. Describe one of them.", a: [
      "Citizens eighteen (18) and older (can vote).",
      "You don't have to pay (a poll tax) to vote.",
      "Any citizen can vote. (Women and men can vote.)",
      "A male citizen of any race (can vote).",
    ].join("\n") },
  { id: 49, q: "What is one responsibility that is only for United States citizens?", a: ["serve on a jury","vote in a federal election"].join("\n") },
  { id: 50, q: "Name one right only for United States citizens.", a: ["vote in a federal election","run for federal office"].join("\n") },
  { id: 51, q: "What are two rights of everyone living in the United States?", a: ["freedom of expression","freedom of speech","freedom of assembly","freedom to petition the government","freedom of religion","the right to bear arms"].join("\n") },
  { id: 52, q: "What do we show loyalty to when we say the Pledge of Allegiance?", a: ["the United States","the flag"].join("\n") },
  { id: 53, q: "What is one promise you make when you become a United States citizen?", a: ["give up loyalty to other countries","defend the Constitution and laws of the United States","obey the laws of the United States","serve in the U.S. military (if needed)","serve (do important work for) the nation (if needed)","be loyal to the United States"].join("\n") },
  { id: 54, q: "How old do citizens have to be to vote for President?", a: "eighteen (18) and older" },
  { id: 55, q: "What are two ways that Americans can participate in their democracy?", a: ["vote","join a political party","help with a campaign","join a civic group","join a community group","give an elected official your opinion on an issue","call Senators and Representatives","publicly support or oppose an issue or policy","run for office","write to a newspaper"].join("\n") },
  { id: 56, q: "When is the last day you can send in federal income tax forms?", a: "April 15" },
  { id: 57, q: "When must all men register for the Selective Service?", a: ["at age eighteen (18)","between eighteen (18) and twenty‑six (26)"].join("\n") },
  { id: 58, q: "What is one reason colonists came to America?", a: ["freedom","political liberty","religious freedom","economic opportunity","practice their religion","escape persecution"].join("\n") },
  { id: 59, q: "Who lived in America before the Europeans arrived?", a: ["American Indians","Native Americans"].join("\n") },
  { id: 60, q: "What group of people was taken to America and sold as slaves?", a: ["Africans","people from Africa"].join("\n") },
  { id: 61, q: "Why did the colonists fight the British?", a: ["because of high taxes (taxation without representation)","because the British army stayed in their houses (quartering)","because they didn't have self‑government"].join("\n") },
  { id: 62, q: "Who wrote the Declaration of Independence?", a: "(Thomas) Jefferson" },
  { id: 63, q: "When was the Declaration of Independence adopted?", a: "July 4, 1776" },
  { id: 64, q: "There were 13 original states. Name three.", a: ["New Hampshire","Massachusetts","Rhode Island","Connecticut","New York","New Jersey","Pennsylvania","Delaware","Maryland","Virginia","North Carolina","South Carolina","Georgia"].join("\n") },
  { id: 65, q: "What happened at the Constitutional Convention?", a: ["The Constitution was written.","The Founding Fathers wrote the Constitution."].join("\n") },
  { id: 66, q: "When was the Constitution written?", a: "1787" },
  { id: 67, q: "The Federalist Papers supported the passage of the U.S. Constitution. Name one of the writers.", a: ["(James) Madison","(Alexander) Hamilton","(John) Jay","Publius"].join("\n") },
  { id: 68, q: "What is one thing Benjamin Franklin is famous for?", a: ["U.S. diplomat","oldest member of the Constitutional Convention","first Postmaster General of the United States","writer of 'Poor Richard's Almanac'","started the first free libraries"].join("\n") },
  { id: 69, q: "Who is the 'Father of Our Country'?", a: "(George) Washington" },
  { id: 70, q: "Who was the first President?", a: "(George) Washington" },
  { id: 71, q: "What territory did the United States buy from France in 1803?", a: ["the Louisiana Territory","Louisiana"].join("\n") },
  { id: 72, q: "Name one war fought by the United States in the 1800s.", a: ["War of 1812","Mexican‑American War","Civil War","Spanish‑American War"].join("\n") },
  { id: 73, q: "Name the U.S. war between the North and the South.", a: ["the Civil War","the War between the States"].join("\n") },
  { id: 74, q: "Name one problem that led to the Civil War.", a: ["slavery","economic reasons","states' rights"].join("\n") },
  { id: 75, q: "What was one important thing that Abraham Lincoln did?", a: ["freed the slaves (Emancipation Proclamation)","saved (or preserved) the Union","led the United States during the Civil War"].join("\n") },
  { id: 76, q: "What did the Emancipation Proclamation do?", a: ["freed the slaves","freed slaves in the Confederacy","freed slaves in the Confederate states","freed slaves in most Southern states"].join("\n") },
  { id: 77, q: "What did Susan B. Anthony do?", a: ["fought for women's rights","fought for civil rights"].join("\n") },
  { id: 78, q: "Name one war fought by the United States in the 1900s.", a: ["World War I","World War II","Korean War","Vietnam War","(Persian) Gulf War"].join("\n") },
  { id: 79, q: "Who was President during World War I?", a: "(Woodrow) Wilson" },
  { id: 80, q: "Who was President during the Great Depression and World War II?", a: "(Franklin) Roosevelt" },
  { id: 81, q: "Who did the United States fight in World War II?", a: "Japan, Germany, and Italy" },
  { id: 82, q: "Before he was President, Eisenhower was a general. What war was he in?", a: "World War II" },
  { id: 83, q: "During the Cold War, what was the main concern of the United States?", a: "Communism" },
  { id: 84, q: "What movement tried to end racial discrimination?", a: "civil rights (movement)" },
  { id: 85, q: "What did Martin Luther King, Jr. do?", a: ["fought for civil rights","worked for equality for all Americans"].join("\n") },
  { id: 86, q: "What major event happened on September 11, 2001, in the United States?", a: "Terrorists attacked the United States." },
  { id: 87, q: "Name one American Indian tribe in the United States.", a: ["Cherokee","Navajo","Sioux","Chippewa","Choctaw","Pueblo","Apache","Iroquois","Creek","Blackfeet","Seminole","Cheyenne","Arawak","Shawnee","Mohegan","Huron","Oneida","Lakota","Crow","Teton","Hopi","Inuit"].join("\n") },
  { id: 88, q: "Name one of the two longest rivers in the United States.", a: ["Missouri (River)","Mississippi (River)"].join("\n") },
  { id: 89, q: "What ocean is on the West Coast of the United States?", a: "Pacific (Ocean)" },
  { id: 90, q: "What ocean is on the East Coast of the United States?", a: "Atlantic (Ocean)" },
  { id: 91, q: "Name one U.S. territory.", a: ["Puerto Rico","U.S. Virgin Islands","American Samoa","Northern Mariana Islands","Guam"].join("\n") },
  { id: 92, q: "Name one state that borders Canada.", a: ["Maine","New Hampshire","Vermont","New York","Pennsylvania","Ohio","Michigan","Minnesota","North Dakota","Montana","Idaho","Washington","Alaska"].join("\n") },
  { id: 93, q: "Name one state that borders Mexico.", a: ["California","Arizona","New Mexico","Texas"].join("\n") },
  { id: 94, q: "What is the capital of the United States?", a: "Washington, D.C." },
  { id: 95, q: "Where is the Statue of Liberty?", a: ["New York (Harbor)","Liberty Island","(Also acceptable: New Jersey / near New York City / on the Hudson River)"].join("\n") },
  { id: 96, q: "Why does the flag have 13 stripes?", a: ["because there were 13 original colonies","because the stripes represent the original colonies"].join("\n") },
  { id: 97, q: "Why does the flag have 50 stars?", a: ["because there is one star for each state","because each star represents a state","because there are 50 states"].join("\n") },
  { id: 98, q: "What is the name of the national anthem?", a: "The Star‑Spangled Banner" },
  { id: 99, q: "When do we celebrate Independence Day?", a: "July 4" },
  { id: 100, q: "Name two national U.S. holidays.", a: ["New Year's Day","Martin Luther King, Jr. Day","Presidents' Day","Memorial Day","Independence Day","Labor Day","Columbus Day","Veterans Day","Thanksgiving","Christmas"].join("\n") },
];

function expandAnswers(q, settings) {
  return typeof q.a === "function" ? q.a(settings) : q.a;
}

// ————— Main Component —————
export default function App() {
  const persisted = useMemo(loadState, []);
  const [settings, setSettings] = useState({ ...defaultOfficials, ...(persisted.settings || {}) });
  const [scores, setScores] = useState(persisted.scores || {}); // { [id]: { weight, seen, correct, mastered } }
  const [onlyDynamic, setOnlyDynamic] = useState(persisted.onlyDynamic || false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [current, setCurrent] = useState(null);
  const [seed, setSeed] = useState(0);
  const [showSettings, setShowSettings] = useState(false); // hidden by default
  const [theme, setTheme] = useState(persisted.theme || 'dark');

  // Build deck with weights
  const deck = useMemo(() => {
    const dynIds = new Set([20, 23, 28, 29, 39, 40, 43, 44, 46, 47]);
    const arr = BASE_QUESTIONS.filter(q => (onlyDynamic ? dynIds.has(q.id) : true)).map(q => {
      const meta = scores[q.id] || { weight: 1, seen: 0, correct: 0, mastered: false };
      return { ...q, weight: meta.weight, meta };
    });
    return arr;
  }, [scores, onlyDynamic, seed]);

  // Pick a starting card
  useEffect(() => {
    if (!current && deck.length) {
      setCurrent(weightedPick(deck));
    }
  }, [deck, current]);

  // Persist
  useEffect(() => {
    saveState({ settings, scores, onlyDynamic, theme });
  }, [settings, scores, onlyDynamic, theme]);

  // Handlers
  const nextCard = () => {
    setShowAnswer(false);
    setCurrent(weightedPick(deck.filter(d => d.id !== current?.id || deck.length === 1)));
  };

  const rate = (knewIt) => {
    if (!current) return;
    setScores(prev => {
      const m = prev[current.id] || { weight: 1, seen: 0, correct: 0, mastered: false };
      const weight = clamp((knewIt ? m.weight * 0.7 : m.weight * 1.35), 0.2, 6);
      const seen = m.seen + 1;
      const correct = m.correct + (knewIt ? 1 : 0); // raw count (not shown as total-correct to avoid >100)
      const mastered = m.mastered || knewIt; // counts at most once
      return { ...prev, [current.id]: { weight, seen, correct, mastered } };
    });
    nextCard();
  };

  const reset = () => {
    setScores({});
    setSeed(x => x + 1);
    setShowAnswer(false);
  };

  const updateSetting = (key, value) => setSettings(s => ({ ...s, [key]: value }));

  const masteredCount = useMemo(() => Object.values(scores).filter(v => v && v.mastered).length, [scores]);
  const seenCount = useMemo(() => Object.values(scores).reduce((s, v) => s + (v?.seen || 0), 0), [scores]);
  const knownPct = useMemo(() => Math.round((100 * masteredCount) / 100), [masteredCount]);

  const isDynamic = (id) => [20, 23, 28, 29, 39, 40, 43, 44, 46, 47].includes(id);

  // UI bits
  const Field = ({ label, value, onChange, placeholder }) => (
    <label className="block text-sm mb-2">
      <span className={`block mb-1 ${theme==='dark' ? 'text-slate-300' : 'text-slate-600'}`}>{label}</span>
      <input
        className={`w-full rounded-2xl p-2 focus:outline-none focus:ring ${theme==='dark' ? 'bg-slate-900 border border-slate-700 text-slate-100' : 'bg-white border border-slate-300 text-slate-900'}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );

  const currentAnswer = current ? expandAnswers(current, settings) : "";

  return (
    <div className={`min-h-screen ${theme==='dark' ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-slate-100' : 'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-900'} p-6`}>
      <div className="max-w-5xl mx-auto">
        <header className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">{CONFIG.title}</h1>
            <p className={`text-sm ${theme==='dark' ? 'text-slate-300' : 'text-slate-700'}`}>{CONFIG.subtitle}</p>
          </div>
          <div className="text-sm flex gap-3 items-center">
            <span className={`px-3 py-1 rounded-2xl shadow ${theme==='dark' ? 'bg-slate-800/70 text-slate-200' : 'bg-white text-slate-800 border border-slate-300'}`}>{CONFIG.knownPrefix} {knownPct}%</span>
            <button onClick={() => setOnlyDynamic(v => !v)} className={`px-3 py-1 rounded-2xl shadow ${onlyDynamic ? 'bg-indigo-600 text-white' : (theme==='dark' ? 'bg-slate-800/70 text-slate-200' : 'bg-white text-slate-800 border border-slate-300')}`}>
              {onlyDynamic ? CONFIG.showDynamicOnlyLabel.on : CONFIG.showDynamicOnlyLabel.off}
            </button>
            <button onClick={() => setCurrent(weightedPick(deck))} className="px-3 py-1 rounded-2xl bg-indigo-600 text-white shadow">Shuffle</button>
            <button onClick={reset} className={`${theme==='dark' ? 'bg-slate-800/70 text-slate-200' : 'bg-white text-slate-800 border border-slate-300'} px-3 py-1 rounded-2xl shadow`}>Reset</button>
            <button onClick={() => setTheme(t => t==='dark' ? 'light' : 'dark')} className="px-3 py-1 rounded-2xl bg-emerald-600 text-white shadow">{theme==='dark' ? 'Light Mode' : 'Dark Mode'}</button>
            <button onClick={() => setShowSettings(v => !v)} className="px-3 py-1 rounded-2xl bg-amber-600 text-white shadow">{showSettings ? "Hide Settings" : "Show Settings"}</button>
          </div>
        </header>

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="[perspective:1200px]">
            <div
              onClick={() => setShowAnswer(v => !v)}
              className={`relative w-full h-64 sm:h-80 rounded-3xl shadow-xl cursor-pointer transition-transform duration-500 [transform-style:preserve-3d] ${theme==='dark' ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-slate-400'} ${showAnswer ? '[transform:rotateY(180deg)]' : ''}`}
            >
              <div className="absolute inset-0 p-6 flex items-center justify-center [backface-visibility:hidden]">
                <div>
                  <div className={`text-xs uppercase tracking-wide mb-2 ${theme==='dark' ? 'text-slate-400' : 'text-slate-500'}`}>Question {current?.id ?? ""} {isDynamic(current?.id) && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100/10 text-amber-700 dark:text-amber-300 border border-amber-300/30">Texas / Current</span>}</div>
                  <div className="text-lg sm:text-xl font-semibold whitespace-pre-line">{current?.q ?? "Loading…"}</div>
                </div>
              </div>
              <div className="absolute inset-0 p-6 flex items-center justify-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <div>
                  <div className={`text-xs uppercase tracking-wide mb-2 ${theme==='dark' ? 'text-slate-400' : 'text-slate-500'}`}>Answer</div>
                  <div className="text-base sm:text-lg whitespace-pre-line">{currentAnswer}</div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-3">
              <button onClick={() => rate(false)} className={`flex-1 py-3 rounded-2xl shadow hover:shadow-md border ${theme==='dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-300'}`}>👎 Don't know</button>
              <button onClick={() => rate(true)} className="flex-1 py-3 rounded-2xl bg-green-600 text-white shadow hover:shadow-md">👍 I knew it</button>
            </div>
            <div className={`mt-2 text-sm ${theme==='dark' ? 'text-slate-300' : 'text-slate-700'}`}>Mastered: {masteredCount}/100 • Seen: {seenCount}</div>
            <div className={`mt-1 text-sm ${theme==='dark' ? 'text-slate-300' : 'text-slate-700'}`}>{CONFIG.tips}</div>
          </div>

          {/* Settings panel (hidden by default) */}
          {showSettings && (
            <div className={`rounded-3xl shadow p-5 space-y-3 border ${theme==='dark' ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}>
              <h2 className="text-lg font-semibold">Quick settings (edit if something changes)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="President" value={settings.president} onChange={(v) => updateSetting("president", v)} />
                <Field label="Vice President" value={settings.vicePresident} onChange={(v) => updateSetting("vicePresident", v)} />
                <Field label="Speaker of the House" value={settings.speaker} onChange={(v) => updateSetting("speaker", v)} />
                <Field label="Chief Justice" value={settings.chiefJustice} onChange={(v) => updateSetting("chiefJustice", v)} />
                <Field label="Texas Governor" value={settings.texasGovernor} onChange={(v) => updateSetting("texasGovernor", v)} />
                <Field label="Texas Capital" value={settings.texasCapital} onChange={(v) => updateSetting("texasCapital", v)} />
                <Field label="Texas U.S. Senator #1" value={settings.texasSenator1} onChange={(v) => updateSetting("texasSenator1", v)} />
                <Field label="Texas U.S. Senator #2" value={settings.texasSenator2} onChange={(v) => updateSetting("texasSenator2", v)} />
                <Field label="Your U.S. Representative" value={settings.texasHouseRep} placeholder="e.g., Brandon Gill (TX‑26)" onChange={(v) => updateSetting("texasHouseRep", v)} />
              </div>
              <div className={`text-xs ${theme==='dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                Don't know your representative? Open <a className="underline" href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noreferrer">Find Your Representative</a> and enter your ZIP+4.
              </div>
            </div>
          )}
        </div>

        <footer className={`mt-8 text-xs ${theme==='dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Data source: USCIS "Civics (History and Government) Questions for the Naturalization Test." For dynamic answers (officials, state items), keep fields above up to date.
        </footer>
      </div>
    </div>
  );
}
