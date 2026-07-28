const FREE_CALCULATION_LIMIT = 15;
const FREE_BIRD_PROFILE_LIMIT = 5;
const TESTER_ACCESS_CODE = "FEATHERLINEFREE";
const STRIPE_PAYMENT_LINK = "PASTE_YOUR_STRIPE_PAYMENT_LINK_HERE";
const CHECKOUT_FUNCTION_URL = "/.netlify/functions/create-checkout-session";
const CUSTOMER_PORTAL_FUNCTION_URL = "/.netlify/functions/create-customer-portal";
const SUPABASE_CONFIG_URL = "/.netlify/functions/supabase-config";
const freeToolIds = ["bird-profiles", "hatch-date", "band-size"];
let supabaseClient = null;
let currentUser = null;
let accountSubscription = null;
let accountPaid = false;
let authReady = false;
let authError = "";

const species = [
  "Green Cheek Conure", "Sun Conure", "Quaker Parrot", "Cockatiel", "Indian Ringneck",
  "Budgie", "Lovebird", "Finch", "Canary", "Macaw", "Amazon", "Pigeon / Dove", "Other"
];

const mutationData = {
  "Green Cheek Conure": ["Normal", "Turquoise", "Cinnamon", "Yellow-sided / Opaline", "Pineapple", "Dilute", "Mint", "American Dilute", "Misty", "Pied", "Blue", "Violet", "Dark Factor"],
  "Sun Conure": ["Normal", "High Red", "High Yellow", "Red Factor", "Pied", "Dilute", "Lutino", "Cinnamon", "Opaline", "Blue series / parblue"],
  "Quaker Parrot": ["Normal", "Blue", "Pallid", "Lutino", "Cinnamon", "Opaline", "Pied", "Misty", "Grey-green", "Dark factor", "Violet", "Turquoise"],
  "Cockatiel": ["Normal Grey", "Lutino", "Pearl", "Cinnamon", "Pied", "Whiteface", "Fallow", "Silver", "Yellowface", "Emerald"],
  "Indian Ringneck": ["Green", "Blue", "Turquoise", "Aqua", "Lutino", "Albino", "Cinnamon", "Pallid", "Opaline", "Violet", "Dark factor", "Grey", "Cleartail", "Pied"],
  "Budgie": ["Normal", "Blue", "Grey", "Violet", "Spangle", "Opaline", "Cinnamon", "Ino", "Pied", "Clearwing", "Dilute", "Yellowface", "Dominant Greywing"],
  "Lovebird": ["Green", "Blue", "Turquoise", "Aqua", "Lutino", "Pallid", "Cinnamon", "Opaline", "Pied", "Dark factor", "Violet", "Dilute"],
  "Finch": ["Normal", "Fawn", "White", "Pied", "Chestnut flanked white", "Black cheek", "Orange breast", "Penguin", "Isabel"],
  "Canary": ["Yellow", "White", "Red factor", "Gloster", "Mosaic", "Frosted", "Intensive", "Lipochrome", "Melanin", "Agate", "Isabel"],
  "Macaw": ["Normal", "Blue", "Pied", "Lutino", "Cinnamon", "Opaline", "Red factor", "Dilute", "Harlequin hybrid note", "Camelot hybrid note"],
  "Amazon": ["Normal", "Blue", "Yellow", "Lutino", "Cinnamon", "Pied", "Fallow", "Red factor", "Dilute"],
  "Pigeon / Dove": ["Wild type", "Recessive red", "Ash red", "Brown", "Dilute", "Spread", "Pied", "Grizzle", "Indigo", "Reduced", "Opal"],
  "Other": ["Normal", "Blue", "Turquoise", "Cinnamon", "Opaline", "Pied", "Dilute", "Lutino", "Dominant", "Recessive", "Sex-linked"]
};

const careAnswers = {
  "cage": "Cage size depends on species and whether the bird is breeding, weaning, or housed as a pet. Bigger is almost always better. Birds should be able to fully stretch wings, climb, perch, and move without hitting bars. For breeding pairs, include space for perches, dishes, safe toys, and a nest box without crowding. Avoid round cages and overcrowding.",
  "split": "Split means the bird carries a hidden recessive or sex-linked gene but does not visually show it. Example: split to blue means the bird can produce blue babies if paired with another bird carrying blue.",
  "hand feeding": "Hand feeding should only be done if you are trained and have the right formula temperature, schedule, sanitation, and emergency plan. Pulling chicks too early can be risky. If a chick is weak, cold, not emptying, or aspirates formula, contact an avian vet or experienced mentor.",
  "clutch": "Responsible breeders usually limit clutches and give birds rest. Many small parrots should not be pushed clutch after clutch. Watch the hen’s weight, calcium, feather condition, behavior, and recovery.",
  "nest": "Nest box size depends on species. The box should allow safe movement without being so large that eggs roll too far. Use safe bedding, inspect often, and keep humidity, cleanliness, and parent stress in mind.",
  "inbreeding": "Avoid close related pairings unless you have an expert conservation/breeding reason and detailed records. Inbreeding can concentrate health issues, weak chicks, poor fertility, and shorter lifespan."
};

const breederTools = [
  { id: "bird-profiles", title: "Bird profiles", description: "Add birds, photos, species, mutations, and notes." },
  { id: "dna-records", title: "DNA testing records", description: "Track DNA sexing, disease panels, dates, and lab names." },
  { id: "lab-records", title: "Lab records", description: "Save lab results, vet notes, gram stains, and follow-up dates." },
  { id: "chick-growth", title: "Chick growth tracker", description: "Track chick weight, age, feeding notes, and growth alerts." },
  { id: "pair-record", title: "Pair record tracker", description: "Record pairings, mutations, splits, dates, and outcomes." },
  { id: "hatch-date", title: "Hatch date calculator", description: "Estimate hatch windows from first egg date by species." },
  { id: "band-size", title: "Band size chart", description: "View common band sizes by species." },
  { id: "clutch-tracker", title: "Clutch tracker", description: "Track egg dates, fertility, hatch dates, and chick status." },
  { id: "profit-calculator", title: "Profit calculator", description: "Estimate sale total, feed/lab costs, and simple profit." }
];

const careGuides = [
  { id: "hand-feeding", title: "Hand feeding basics" },
  { id: "nest-box", title: "Nest box sizes" },
  { id: "incubation", title: "Incubation days by species" },
  { id: "weaning", title: "Weaning age" },
  { id: "season", title: "Breeding season" },
  { id: "cage", title: "Safe cage setup" },
  { id: "inbreeding", title: "Avoiding inbreeding" },
  { id: "records", title: "Record keeping" },
  { id: "warning-signs", title: "Baby bird warning signs" }
];

const incubationDays = {
  "Green Cheek Conure": "22-25 days", "Sun Conure": "23-27 days", "Quaker Parrot": "23-28 days",
  "Cockatiel": "18-21 days", "Indian Ringneck": "22-24 days", "Budgie": "18-21 days",
  "Lovebird": "21-24 days", "Finch": "12-16 days", "Canary": "13-14 days",
  "Macaw": "24-30 days", "Amazon": "24-29 days", "Pigeon / Dove": "14-19 days", "Other": "Check species record"
};

const nestBoxSizes = {
  "Green Cheek Conure": "10 x 10 x 12 in, 2.5-3 in entrance",
  "Sun Conure": "12 x 12 x 18 in, 3 in entrance",
  "Quaker Parrot": "12 x 12 x 18 in, 3 in entrance",
  "Cockatiel": "10 x 10 x 12 in, 2.5 in entrance",
  "Indian Ringneck": "12 x 12 x 24 in, 3 in entrance",
  "Budgie": "7 x 7 x 10 in, 1.5-2 in entrance",
  "Lovebird": "8 x 8 x 10 in, 2 in entrance",
  "Finch": "Small enclosed nest or basket; varies by finch type",
  "Canary": "Open cup nest, usually 4-5 in wide",
  "Macaw": "Large vertical box; commonly 24 x 24 x 36+ in by species",
  "Amazon": "12 x 12 x 24 in to 16 x 16 x 30 in by species",
  "Pigeon / Dove": "Open platform/bowl nest, about 10-14 in wide",
  "Other": "Use species-specific references and breeder mentor guidance"
};

const bandSizes = {
  "Green Cheek Conure": "5.5 mm", "Sun Conure": "6.5 mm", "Quaker Parrot": "6.0-6.5 mm",
  "Cockatiel": "5.0-5.5 mm", "Indian Ringneck": "7.0-7.5 mm", "Budgie": "4.0-4.5 mm",
  "Lovebird": "4.5-5.0 mm", "Finch": "2.5-3.0 mm", "Canary": "3.0 mm",
  "Macaw": "10-14 mm by species", "Amazon": "8-10 mm by species", "Pigeon / Dove": "7-9 mm by type", "Other": "Confirm with supplier"
};

const weaningAges = {
  "Green Cheek Conure": "8-10 weeks", "Sun Conure": "10-14 weeks", "Quaker Parrot": "8-10 weeks",
  "Cockatiel": "7-9 weeks", "Indian Ringneck": "10-12 weeks", "Budgie": "5-7 weeks",
  "Lovebird": "6-8 weeks", "Finch": "4-6 weeks", "Canary": "4-5 weeks",
  "Macaw": "12-24+ weeks by species", "Amazon": "10-16 weeks", "Pigeon / Dove": "4-6 weeks", "Other": "Depends on species"
};

function getUsage() {
  return JSON.parse(localStorage.getItem("fl_usage") || '{"calculations":0,"profiles":0,"paid":false}');
}
function setUsage(usage) { localStorage.setItem("fl_usage", JSON.stringify(usage)); }
function isPaid() { return getUsage().paid || accountPaid; }
function upgradeUrl() { return STRIPE_PAYMENT_LINK.startsWith("http") ? STRIPE_PAYMENT_LINK : "#billing"; }

function subscriptionIsActive(subscription) {
  return ["active", "trialing"].includes(subscription?.status);
}

async function loadAccountSubscription() {
  accountSubscription = null;
  accountPaid = false;
  if (!supabaseClient || !currentUser) return null;
  try {
    const { data, error } = await supabaseClient
      .from("subscriptions")
      .select("status, plan, current_period_end, stripe_customer_id, stripe_subscription_id, updated_at")
      .eq("user_id", currentUser.id)
      .maybeSingle();
    if (error) throw error;
    accountSubscription = data || null;
    accountPaid = subscriptionIsActive(accountSubscription);
    return accountSubscription;
  } catch (error) {
    console.warn("Subscription status could not load:", error.message);
    return null;
  }
}

async function initSupabaseAuth() {
  try {
    if (!window.supabase) throw new Error("Supabase library did not load.");
    const response = await fetch(SUPABASE_CONFIG_URL);
    const config = await response.json();
    if (!response.ok) throw new Error(config.error || "Supabase config failed.");
    supabaseClient = window.supabase.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data } = await supabaseClient.auth.getUser();
    currentUser = data.user || null;
    await loadAccountSubscription();
    supabaseClient.auth.onAuthStateChange(async (_event, session) => {
      currentUser = session?.user || null;
      await loadAccountSubscription();
      updateAuthStatus();
      if (location.hash.replace("#", "").startsWith("account")) account();
      if (location.hash.replace("#", "").startsWith("billing")) billing();
    });
    authReady = true;
  } catch (error) {
    authError = error.message || "Supabase login is not configured yet.";
  }
  updateAuthStatus();
  if (location.hash.replace("#", "").startsWith("account")) account();
}

function updateAuthStatus() {
  const status = document.getElementById("authStatus");
  if (!status) return;
  if (currentUser) {
    status.innerHTML = `<a href="#account">Signed in<br><span>${currentUser.email}</span></a>`;
    status.classList.add("signed-in");
  } else {
    status.innerHTML = `<a href="#account">Sign in</a>`;
    status.classList.remove("signed-in");
  }
}

async function startCheckout() {
  if (!currentUser || !supabaseClient) {
    alert("Please sign in before upgrading so Full Access can be saved to your account.");
    location.hash = "#account";
    return;
  }
  if (STRIPE_PAYMENT_LINK.startsWith("http")) {
    window.location.href = STRIPE_PAYMENT_LINK;
    return;
  }
  const buttons = document.querySelectorAll("[data-checkout-button]");
  buttons.forEach(btn => {
    btn.disabled = true;
    btn.textContent = "Opening Stripe...";
  });
  try {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error("Please sign in again before upgrading.");
    const response = await fetch(CHECKOUT_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      }
    });
    const data = await response.json();
    if (!response.ok || !data.url) throw new Error(data.error || "Stripe checkout could not start.");
    window.location.href = data.url;
  } catch (error) {
    alert("Billing is almost ready, but Stripe checkout did not open. Check that STRIPE_SECRET_KEY and STRIPE_PRICE_ID are saved in Netlify, then redeploy. " + error.message);
    buttons.forEach(btn => {
      btn.disabled = false;
      btn.textContent = "Upgrade with Stripe";
    });
  }
}

async function openCustomerPortal() {
  if (!currentUser || !supabaseClient) {
    alert("Please sign in first.");
    location.hash = "#account";
    return;
  }
  const buttons = document.querySelectorAll("[data-portal-button]");
  buttons.forEach(btn => {
    btn.disabled = true;
    btn.textContent = "Opening portal...";
  });
  try {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error("Please sign in again.");
    const response = await fetch(CUSTOMER_PORTAL_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      }
    });
    const data = await response.json();
    if (!response.ok || !data.url) throw new Error(data.error || "Stripe portal could not open.");
    window.location.href = data.url;
  } catch (error) {
    alert("Could not open Stripe billing portal yet. " + error.message);
    buttons.forEach(btn => {
      btn.disabled = false;
      btn.textContent = "Manage billing in Stripe";
    });
  }
}

function page() {
  const hash = location.hash.replace("#", "") || "home";
  if (hash.startsWith("calculator")) return calculator();
  if (hash.startsWith("tool/")) return toolDetail(hash.split("/")[1]);
  if (hash.startsWith("care/")) return careDetail(hash.split("/")[1]);
  if (hash.startsWith("tools")) return tools();
  if (hash.startsWith("community")) return community();
  if (hash.startsWith("messages")) return messages();
  if (hash.startsWith("profile")) return breederProfile();
  if (hash.startsWith("care")) return care();
  if (hash.startsWith("qa")) return qa();
  if (hash.startsWith("billing")) return billing();
  if (hash.startsWith("account")) return account();
  if (hash.startsWith("checkout-success")) return checkoutSuccess();
  if (hash.startsWith("refunds")) return legalPage("refunds");
  if (hash.startsWith("privacy")) return legalPage("privacy");
  if (hash.startsWith("terms")) return legalPage("terms");
  if (hash.startsWith("contact")) return contactPage();
  if (hash.startsWith("access")) return accessCodePage();
  return home();
}

function home() {
  document.getElementById("app").innerHTML = `
    <section class="wrap hero">
      <div class="hero-card">
        <div class="eyebrow">Responsible breeder education</div>
        <h1>Understand the genes. Raise healthier birds.</h1>
        <p>Featherline Genetics helps breeders estimate chick color outcomes, organize bird profiles, track records, and learn beginner-friendly inheritance patterns.</p>
        <div class="actions">
          <a class="btn primary" href="#calculator">Try calculator</a>
          <a class="btn ghost" href="#tools">Breeder tools</a>
          <a class="btn gold" href="#billing">Full access $8.99/mo</a>
        </div>
      </div>
      <div class="card">
        <h2>Free plan</h2>
        <p class="price">15 + 5</p>
        <p>Free users get up to 15 genetics calculations and 5 bird profiles. Upgrade for unlimited access.</p>
      </div>
    </section>
    <section class="wrap">
      <h2>Built for bird breeders</h2>
      <div class="grid">
        ${["Genetics calculator", "Breeder profiles", "Connect with breeders", "Bird profiles", "DNA & lab records", "Q&A helper"].map(x => `<div class="card"><h3>${x}</h3><p>Simple, mobile-friendly tools for daily breeder record keeping and planning.</p></div>`).join("")}
      </div>
    </section>`;
}

function calculator() {
  const u = getUsage();
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <div class="calculator-hero">
        <div>
          <div class="eyebrow">Bigger breeder calculator</div>
          <h2>Genetics Calculator</h2>
          <p>Select visual mutations and known splits for each parent. The result will show estimated chick color combinations, possible split carriers, and planning notes.</p>
        </div>
        <div class="usage-badge">Free used<br><strong>${u.calculations}/${FREE_CALCULATION_LIMIT}</strong></div>
      </div>
      <div class="tool-panel calculator-panel">
        <div class="form-grid">
          <label>Species<select id="species">${species.map(s => `<option>${s}</option>`).join("")}</select></label>
          <label>Inheritance note<select id="inheritanceMode"><option>Use breeder estimate</option><option>Sex-linked focus</option><option>Recessive focus</option><option>Dominant focus</option><option>Co-dominant / incomplete dominant focus</option></select></label>
        </div>
        <label class="pill-check outcome-name-toggle"><input id="showOutcomeNames" type="checkbox" checked> Show breeder outcome names like Mooncheek, Suncheek, Opamint, Pineapple, Mint, etc.</label>
        <div class="parent-grid">
          <div class="parent-card">
            <h3>Male visual mutations</h3>
            <div id="maleMutations" class="check-grid"></div>
            <h3>Male known splits</h3>
            <div id="maleSplits" class="check-grid split-grid"></div>
          </div>
          <div class="parent-card">
            <h3>Female visual mutations</h3>
            <div id="femaleMutations" class="check-grid"></div>
            <h3>Female known splits</h3>
            <div id="femaleSplits" class="check-grid split-grid"></div>
          </div>
        </div>
        <div class="actions">
          <button class="btn primary" onclick="calculate()">Calculate outcomes</button>
          <button class="btn ghost" onclick="resetCalc()">Reset calculator</button>
        </div>
        <div id="calcResults" class="results"></div>
      </div>
    </section>`;
  bindMutationLists();
}

function bindMutationLists() {
  const sel = document.getElementById("species");
  const render = () => {
    const muts = mutationData[sel.value] || mutationData.Other;
    ["maleMutations", "femaleMutations", "maleSplits", "femaleSplits"].forEach(id => {
      document.getElementById(id).innerHTML = muts.map(m => `<label class="pill-check"><input type="checkbox" value="${m}">${m}</label>`).join("");
    });
  };
  sel.onchange = render;
  render();
}

function checked(id) {
  return [...document.querySelectorAll(`#${id} input:checked`)].map(x => x.value);
}

function calculate() {
  const u = getUsage();
  if (!isPaid() && u.calculations >= FREE_CALCULATION_LIMIT) {
    document.getElementById("calcResults").innerHTML = paywall("You used your 15 free genetics calculations.");
    return;
  }
  u.calculations += isPaid() ? 0 : 1;
  setUsage(u);
  const male = checked("maleMutations");
  const female = checked("femaleMutations");
  const maleSplits = checked("maleSplits");
  const femaleSplits = checked("femaleSplits");
  const shared = male.filter(x => female.includes(x));
  const possible = [...new Set([...male, ...female, ...maleSplits, ...femaleSplits])].filter(x => !["Normal", "Wild type", "Green"].includes(x));
  const inheritanceMode = document.getElementById("inheritanceMode")?.value || "Use breeder estimate";
  const combos = buildColorCombos(male, female, maleSplits, femaleSplits, inheritanceMode);
  const namedMutations = nameChickMutations(male, female, maleSplits, femaleSplits);
  const outcomeNames = document.getElementById("showOutcomeNames")?.checked ? breederOutcomeNames(male, female, maleSplits, femaleSplits) : [];
  const rows = [
    { pct: shared.length ? 50 : 25, label: shared.length ? `Higher chance visual ${shared.join(" + ")}` : `Visual traits can follow either parent depending on inheritance` },
    { pct: 25, label: `Possible split carriers: ${[...new Set([...maleSplits, ...femaleSplits])].slice(0, 5).join(", ") || "none selected"}` },
    { pct: 25, label: `Normal or lower-visual chicks are still possible when genes do not pair up` }
  ];
  document.getElementById("calcResults").innerHTML = `
    <p><strong>Estimate:</strong> These are simplified breeder-planning estimates. Use confirmed parent genetics for more accuracy.</p>
    ${rows.map(r => `<div class="result-row"><strong>${r.pct}%</strong><div><div>${r.label}</div><div class="bar"><span style="width:${r.pct}%"></span></div></div></div>`).join("")}
    <div class="combo-box">
      <h3>Expected chick color combinations</h3>
      <p class="muted">Percentages below are calculated from the selected visual traits and known splits. Confirmed DNA/genotypes make these estimates stronger.</p>
      <div class="combo-grid">${combos.map(c => `<div class="combo-card"><div class="combo-card-head"><span class="color-dot" style="background:${c.color}"></span><span class="combo-percent">${c.pct}%</span></div><strong>${c.name}</strong><div class="bar combo-mini-bar"><span style="width:${c.pct}%"></span></div><p>${c.note}</p></div>`).join("")}</div>
    </div>
    <div class="combo-box">
      <h3>Named chick mutations to watch for</h3>
      <div class="mutation-name-list">${namedMutations.map(m => `<div><strong>${m.name}</strong><span>${m.type}</span><p>${m.reason}</p></div>`).join("")}</div>
    </div>
    ${outcomeNames.length ? `<div class="combo-box premium-name-box">
      <h3>Breeder outcome names / common combo names</h3>
      <p class="muted">These are common breeder nickname-style names based on selected visual traits and splits. Exact naming can vary by species and breeder line.</p>
      <div class="mutation-name-list">${outcomeNames.map(m => `<div><strong>${m.name}</strong><span>${m.confidence}</span><p>${m.formula}</p></div>`).join("")}</div>
    </div>` : ""}
    <p class="muted">Color preview genes considered: ${possible.join(" + ") || "normal/wild type"}.</p>`;
}

function resetCalc() {
  document.querySelectorAll("input[type=checkbox]").forEach(x => x.checked = false);
  document.getElementById("calcResults").innerHTML = "";
}

function buildColorCombos(male, female, maleSplits, femaleSplits, inheritanceMode = "Use breeder estimate") {
  const traits = [...new Set([...male, ...female, ...maleSplits, ...femaleSplits])]
    .filter(x => !["Normal", "Wild type", "Green"].includes(x))
    .slice(0, 8);
  if (!traits.length) {
    return [{ name: "Normal / wild type", color: "#5f7f5b", pct: 100, note: "No visual mutations or known splits were selected." }];
  }

  const chances = traits.map(trait => ({
    trait,
    chance: visualChanceForTrait(trait, male, female, maleSplits, femaleSplits, inheritanceMode)
  }));
  const combos = [];
  const totalMasks = Math.min(Math.pow(2, chances.length), 256);
  for (let mask = 0; mask < totalMasks; mask++) {
    const shown = [];
    let probability = 1;
    chances.forEach((item, index) => {
      const showTrait = Boolean(mask & (1 << index));
      const visualDecimal = item.chance / 100;
      probability *= showTrait ? visualDecimal : (1 - visualDecimal);
      if (showTrait) shown.push(item.trait);
    });
    const pct = probability * 100;
    if (pct >= 1) {
      combos.push({
        name: shown.length ? comboNameForTraits(shown) : "Normal / no visual mutation",
        color: shown.length > 1 ? "linear-gradient(135deg,#5f7f5b,#56a6c2,#e2a94b)" : colorForTrait(shown[0] || "Normal"),
        pct,
        shown,
        note: shown.length ? `Expected visual chick combo: ${shown.join(" + ")}.` : "Chick may look normal/wild type but can still carry hidden splits."
      });
    }
  }

  return normalizeDisplayedPercentages(combos.sort((a, b) => b.pct - a.pct));
}

function visualChanceForTrait(trait, male, female, maleSplits, femaleSplits, inheritanceMode = "Use breeder estimate") {
  const maleVisual = male.includes(trait);
  const femaleVisual = female.includes(trait);
  const maleSplit = maleSplits.includes(trait);
  const femaleSplit = femaleSplits.includes(trait);
  const mode = inheritanceMode.toLowerCase();

  if (maleVisual && femaleVisual) return 100;
  if ((maleVisual && femaleSplit) || (femaleVisual && maleSplit)) return 50;
  if (maleSplit && femaleSplit) return 25;

  if (mode.includes("recessive")) {
    if (maleVisual || femaleVisual) return 0;
    if (maleSplit || femaleSplit) return 0;
  }
  if (mode.includes("dominant") || mode.includes("co-dominant") || mode.includes("incomplete")) {
    if (maleVisual && femaleVisual) return 75;
    if (maleVisual || femaleVisual) return 50;
    if (maleSplit || femaleSplit) return 0;
  }
  if (mode.includes("sex-linked")) {
    if (maleVisual && femaleVisual) return 100;
    if (maleVisual || femaleVisual) return 50;
    if (maleSplit && femaleVisual) return 50;
    if (maleSplit || femaleSplit) return 25;
  }

  if (maleVisual || femaleVisual) return 50;
  if (maleSplit || femaleSplit) return 0;
  return 0;
}

function normalizeDisplayedPercentages(combos) {
  if (!combos.length) return [{ name: "Lower probability / hidden splits", color: "#8aa58c", pct: 100, note: "Most expected outcomes are hidden-carrier possibilities under 1% each." }];
  const visible = combos.slice(0, 8);
  const visibleRaw = visible.reduce((sum, item) => sum + item.pct, 0);
  const otherRaw = Math.max(0, 100 - visibleRaw);
  const rounded = visible.map(item => ({ ...item, pct: Math.max(1, Math.round(item.pct)) }));
  if (otherRaw >= 1) {
    rounded.push({
      name: "Other lower-probability combinations",
      color: "linear-gradient(135deg,#d8e6d9,#f3e4c7)",
      pct: Math.round(otherRaw),
      note: "Additional possible chick combinations under the main displayed outcomes."
    });
  }
  const diff = 100 - rounded.reduce((sum, item) => sum + item.pct, 0);
  if (rounded.length && Math.abs(diff) <= 3) rounded[rounded.length - 1].pct += diff;
  return rounded;
}

function comboNameForTraits(traits) {
  const has = (...items) => items.every(item => traits.includes(item));
  if (has("Turquoise", "Cinnamon", "Yellow-sided / Opaline", "Dilute")) return "Mooncheek";
  if (has("Cinnamon", "Yellow-sided / Opaline", "Dilute")) return "Suncheek";
  if (has("Turquoise", "Cinnamon", "Yellow-sided / Opaline")) return "Turquoise Pineapple";
  if (has("Turquoise", "Cinnamon", "Dilute")) return "Cinnamon Mint / Dilute Cinnamon Turquoise";
  if (has("Turquoise", "Yellow-sided / Opaline", "Dilute")) return "Opamint / Mint Opaline family";
  if (has("Yellow-sided / Opaline", "Mint")) return "Opamint / Opaline Mint";
  if (has("Cinnamon", "Yellow-sided / Opaline")) return "Pineapple";
  if (has("Turquoise", "Dilute")) return "Mint";
  if (has("Turquoise", "Cinnamon")) return "Cinnamon Turquoise";
  if (has("Turquoise", "Yellow-sided / Opaline")) return "Turquoise Yellow-sided / Opaline";
  if (has("Blue", "Cinnamon")) return "Cinnamon Blue";
  if (has("Blue", "Pied")) return "Blue Pied";
  return traits.join(" + ");
}

function nameChickMutations(male, female, maleSplits, femaleSplits) {
  const visual = [...new Set([...male, ...female])].filter(x => !["Normal", "Wild type", "Green"].includes(x));
  const splitGenes = [...new Set([...maleSplits, ...femaleSplits])].filter(x => !["Normal", "Wild type", "Green"].includes(x));
  const names = [];
  if (visual.includes("Cinnamon") && (visual.includes("Turquoise") || splitGenes.includes("Turquoise"))) {
    names.push({ name: "Cinnamon Turquoise", type: "visual color combination", reason: "Cinnamon is selected visually and turquoise is visual or carried in the pair." });
  }
  if ((visual.includes("Yellow-sided / Opaline") || visual.includes("Opaline")) && visual.includes("Cinnamon")) {
    names.push({ name: "Pineapple / Opaline Cinnamon family", type: "sex-linked combination", reason: "Yellow-sided/opaline plus cinnamon can produce pineapple-type color families in conures." });
  }
  if (visual.includes("Turquoise") && (visual.includes("Yellow-sided / Opaline") || visual.includes("Opaline"))) {
    names.push({ name: "Turquoise Opaline / Yellow-sided Turquoise", type: "visual combination", reason: "Both turquoise and opaline/yellow-sided are selected as visual traits." });
  }
  splitGenes.forEach(gene => {
    const paired = maleSplits.includes(gene) && femaleSplits.includes(gene);
    names.push({ name: paired ? `Possible visual ${gene}` : `Split to ${gene}`, type: paired ? "possible visual from paired splits" : "hidden carrier", reason: paired ? "Both parents are marked split, so visual chicks become possible." : "At least one parent is marked split, so some chicks may carry it hidden." });
  });
  visual.forEach(gene => names.push({ name: gene, type: "possible visual mutation", reason: "This visual trait is selected in one or both parents." }));
  const unique = [];
  names.forEach(item => {
    if (!unique.some(x => x.name === item.name)) unique.push(item);
  });
  return unique.slice(0, 10).length ? unique.slice(0, 10) : [{ name: "Normal / wild type", type: "base color", reason: "No visual mutations selected, so normal-type chicks are the main estimate." }];
}

function breederOutcomeNames(male, female, maleSplits, femaleSplits) {
  const visual = new Set([...male, ...female]);
  const splits = new Set([...maleSplits, ...femaleSplits]);
  const any = new Set([...visual, ...splits]);
  const has = (...traits) => traits.every(trait => any.has(trait));
  const visualHas = (...traits) => traits.every(trait => visual.has(trait));
  const add = [];
  const push = (name, confidence, formula) => add.push({ name, confidence, formula });

  if (visualHas("Cinnamon", "Yellow-sided / Opaline")) {
    push("Pineapple", "high match", "Cinnamon + Yellow-sided / Opaline visual combination.");
  }
  if (has("Cinnamon", "Yellow-sided / Opaline", "Dilute")) {
    push("Suncheek", visualHas("Cinnamon", "Yellow-sided / Opaline", "Dilute") ? "high match" : "possible if splits pair", "Cinnamon + Yellow-sided / Opaline + Dilute.");
  }
  if (has("Cinnamon", "Yellow-sided / Opaline", "Dilute", "Turquoise")) {
    push("Mooncheek", visualHas("Cinnamon", "Yellow-sided / Opaline", "Dilute", "Turquoise") ? "high match" : "possible if splits pair", "Turquoise + Cinnamon + Yellow-sided / Opaline + Dilute.");
  }
  if (has("Yellow-sided / Opaline", "Mint")) {
    push("Opamint / Opaline Mint", visualHas("Yellow-sided / Opaline", "Mint") ? "high match" : "possible if splits pair", "Opaline / Yellow-sided combined with Mint.");
  }
  if (has("Turquoise", "Dilute")) {
    push("Mint", visualHas("Turquoise", "Dilute") ? "high match" : "possible if splits pair", "Turquoise + Dilute family; many breeders call this Mint in green cheek lines.");
  }
  if (has("Turquoise", "Cinnamon")) {
    push("Cinnamon Turquoise", visualHas("Turquoise", "Cinnamon") ? "high match" : "possible if splits pair", "Turquoise + Cinnamon.");
  }
  if (has("Turquoise", "Yellow-sided / Opaline")) {
    push("Turquoise Yellow-sided / Turquoise Opaline", visualHas("Turquoise", "Yellow-sided / Opaline") ? "high match" : "possible if splits pair", "Turquoise + Yellow-sided / Opaline.");
  }
  if (has("American Dilute", "Turquoise")) {
    push("Turquoise American Dilute", visualHas("American Dilute", "Turquoise") ? "high match" : "possible if splits pair", "Turquoise + American Dilute.");
  }
  if (has("Violet", "Turquoise")) {
    push("Violet Turquoise", visualHas("Violet", "Turquoise") ? "high match" : "possible if splits pair", "Violet factor + Turquoise.");
  }
  if (has("Blue", "Cinnamon")) {
    push("Cinnamon Blue", visualHas("Blue", "Cinnamon") ? "high match" : "possible if splits pair", "Blue series + Cinnamon.");
  }
  if (has("Lutino", "Blue")) {
    push("Albino / White Ino family", visualHas("Lutino", "Blue") ? "high match" : "possible if splits pair", "Ino/Lutino with Blue series can produce albino-type naming in some species.");
  }
  if (has("Pied", "Blue")) {
    push("Blue Pied", visualHas("Pied", "Blue") ? "high match" : "possible if splits pair", "Blue series + Pied.");
  }
  if (has("Pied", "Cinnamon")) {
    push("Cinnamon Pied", visualHas("Pied", "Cinnamon") ? "high match" : "possible if splits pair", "Cinnamon + Pied.");
  }

  const unique = [];
  add.forEach(item => {
    if (!unique.some(x => x.name === item.name)) unique.push(item);
  });
  return unique.slice(0, 12);
}

function colorForTrait(trait) {
  const t = trait.toLowerCase();
  if (t.includes("blue") || t.includes("turquoise") || t.includes("aqua")) return "#56a6c2";
  if (t.includes("cinnamon") || t.includes("fawn")) return "#b77b4b";
  if (t.includes("yellow") || t.includes("lutino")) return "#f0c84b";
  if (t.includes("red")) return "#d85b4a";
  if (t.includes("violet")) return "#7c5cc4";
  if (t.includes("pied") || t.includes("white")) return "#f7f7ef";
  if (t.includes("dilute") || t.includes("misty") || t.includes("silver")) return "#aeb8ad";
  if (t.includes("opaline") || t.includes("pearl")) return "#8bc58a";
  return "#5f7f5b";
}

async function loadBirdProfiles() {
  if (currentUser && supabaseClient) {
    const { data, error } = await supabaseClient
      .from("bird_profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []).map(row => ({
      id: row.id,
      name: row.name,
      species: row.species,
      mutation: row.mutation,
      photo: row.photo,
      source: "supabase"
    }));
  }
  return JSON.parse(localStorage.getItem("fl_profiles") || "[]").map((p, index) => ({ ...p, id: p.id || `local-${index}`, source: "local" }));
}

async function tools() {
  const app = document.getElementById("app");
  app.innerHTML = `
    <section class="wrap">
      <h2>Breeder Tools</h2>
      <div class="tool-panel"><h3>Loading bird profiles...</h3><p>Checking account storage.</p></div>
    </section>`;
  let profiles = [];
  let loadError = "";
  try {
    profiles = await loadBirdProfiles();
  } catch (error) {
    loadError = error.message || "Could not load Supabase bird profiles.";
    profiles = JSON.parse(localStorage.getItem("fl_profiles") || "[]").map(p => ({ ...p, source: "local" }));
  }
  const u = getUsage();
  const storageNote = currentUser
    ? `Signed in as ${currentUser.email}. Bird profiles are saved online to Supabase.`
    : `Guest mode: bird profiles are saved only on this device. Sign in on the Account page to save online.`;
  app.innerHTML = `
    <section class="wrap">
      <h2>Breeder Tools</h2>
      <p>Click a tool below to open it. These are working setup panels, not just display cards.</p>
      <div class="grid">
        ${breederTools.map(t => `<a class="card tool-card-link ${!freeToolIds.includes(t.id) ? "locked-card" : ""}" href="#tool/${t.id}"><div class="tool-status">${freeToolIds.includes(t.id) ? "Free" : "Full Access"}</div><h3>${t.title}</h3><p>${t.description}</p><span>${freeToolIds.includes(t.id) ? "Open free tool →" : "Unlock tool →"}</span></a>`).join("")}
      </div>
      <div class="actions"><a class="btn primary" href="#profile">Create breeder profile</a><a class="btn ghost" href="#community">Connect with breeders</a></div>
      <div class="tool-panel">
        <h2>Bird Profiles</h2>
        <p>${storageNote}</p>
        <p>Free profiles used: ${profiles.length}/${FREE_BIRD_PROFILE_LIMIT}</p>
        ${loadError ? `<div class="qa-answer">Supabase note: ${loadError}<br>Showing local browser profiles for now. Make sure the bird_profiles table SQL has been run.</div>` : ""}
        <div class="form-grid">
          <input id="birdName" placeholder="Bird name">
          <select id="birdSpecies">${species.map(s => `<option>${s}</option>`).join("")}</select>
          <input id="birdMutation" placeholder="Mutations / splits">
          <input id="birdPhoto" type="file" accept="image/*">
        </div>
        <div class="actions"><button class="btn primary" onclick="addBird()">Add bird profile</button></div>
        <div id="profileStatus"></div>
        <div class="profile-list">${profiles.length ? profiles.map(p => birdCard(p)).join("") : `<div class="card"><h3>No bird profiles yet</h3><p>Add your first bird above.</p></div>`}</div>
      </div>
    </section>`;
}

function toolDetail(id) {
  const tool = breederTools.find(t => t.id === id) || breederTools[0];
  let content = "";
  if (!isPaid() && !freeToolIds.includes(id)) {
    document.getElementById("app").innerHTML = `
      <section class="wrap">
        <div class="actions"><a class="btn ghost" href="#tools">← Back to breeder tools</a></div>
        <div class="tool-panel">${lockedToolPaywall(tool.title)}</div>
      </section>`;
    return;
  }
  if (id === "bird-profiles") return tools();
  if (id === "band-size") content = dataTable("Band size chart", bandSizes, "Common band size");
  if (id === "hatch-date") content = hatchDateTool();
  if (id === "dna-records") content = recordTool("DNA testing records", "fl_dna_records", ["Bird name", "Lab", "Test type", "Result", "Date"]);
  if (id === "lab-records") content = recordTool("Lab records", "fl_lab_records", ["Bird name", "Lab / vet", "Test", "Result / notes", "Follow-up date"]);
  if (id === "chick-growth") content = recordTool("Chick growth tracker", "fl_growth_records", ["Chick ID", "Age / hatch date", "Weight", "Feeding notes", "Health notes"]);
  if (id === "pair-record") content = recordTool("Pair record tracker", "fl_pair_records", ["Male", "Female", "Visual mutations", "Known splits", "Outcome notes"]);
  if (id === "clutch-tracker") content = recordTool("Clutch tracker", "fl_clutch_records", ["Pair", "Egg date", "Fertile?", "Hatch date", "Chick status"]);
  if (id === "profit-calculator") content = profitTool();
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <div class="actions"><a class="btn ghost" href="#tools">← Back to breeder tools</a></div>
      <h2>${tool.title}</h2>
      <p>${tool.description}</p>
      <div class="tool-panel">${content}</div>
    </section>`;
}

function dataTable(title, data, valueLabel) {
  return `<h3>${title}</h3><div class="table-list">
    ${Object.entries(data).map(([name, value]) => `<div class="table-row"><strong>${name}</strong><span>${valueLabel}: ${value}</span></div>`).join("")}
  </div><p class="muted">Always confirm with your band supplier, avian vet, or experienced species mentor because birds and lines can vary.</p>`;
}

function hatchDateTool() {
  return `
    <div class="form-grid">
      <label>Species<select id="hatchSpecies">${species.map(s => `<option>${s}</option>`).join("")}</select></label>
      <label>First egg date<input id="eggDate" type="date"></label>
    </div>
    <div class="actions"><button class="btn primary" onclick="calculateHatchDate()">Calculate hatch window</button></div>
    <div id="hatchResult"></div>
    ${dataTable("Incubation reference", incubationDays, "Incubation")}`;
}

function calculateHatchDate() {
  const selected = document.getElementById("hatchSpecies").value;
  const rawDate = document.getElementById("eggDate").value;
  if (!rawDate) {
    hatchResult.innerHTML = `<div class="qa-answer">Choose the first egg date first.</div>`;
    return;
  }
  const range = incubationDays[selected] || "";
  const nums = range.match(/\d+/g)?.map(Number) || [21, 25];
  const start = new Date(rawDate);
  const end = new Date(rawDate);
  start.setDate(start.getDate() + nums[0]);
  end.setDate(end.getDate() + (nums[1] || nums[0]));
  hatchResult.innerHTML = `<div class="qa-answer"><strong>${selected}</strong><br>Estimated hatch window: ${start.toLocaleDateString()} to ${end.toLocaleDateString()}<br>Reference range: ${range}</div>`;
}

function recordTool(title, storageKey, fields) {
  const rows = JSON.parse(localStorage.getItem(storageKey) || "[]");
  return `
    <h3>${title}</h3>
    <div class="form-grid">
      ${fields.map((f, i) => `<input id="record${i}" placeholder="${f}">`).join("")}
    </div>
    <div class="actions"><button class="btn primary" onclick="saveRecord('${storageKey}', ${fields.length})">Save record</button></div>
    <div class="table-list">${rows.length ? rows.map(r => `<div class="table-row"><strong>${r[0] || "Record"}</strong><span>${r.slice(1).filter(Boolean).join(" • ")}</span></div>`).join("") : `<div class="table-row"><strong>No records yet</strong><span>Add your first record above.</span></div>`}</div>`;
}

function saveRecord(storageKey, count) {
  const rows = JSON.parse(localStorage.getItem(storageKey) || "[]");
  const row = Array.from({ length: count }, (_, i) => document.getElementById(`record${i}`).value);
  rows.unshift(row);
  localStorage.setItem(storageKey, JSON.stringify(rows));
  toolDetail(location.hash.split("/")[1]);
}

function profitTool() {
  return `
    <div class="form-grid">
      <label>Expected sale total<input id="saleTotal" type="number" placeholder="Example: 800"></label>
      <label>Feed / formula costs<input id="feedCost" type="number" placeholder="Example: 90"></label>
      <label>Lab / DNA / vet costs<input id="labCost" type="number" placeholder="Example: 65"></label>
      <label>Supplies / bands / bedding<input id="supplyCost" type="number" placeholder="Example: 45"></label>
    </div>
    <div class="actions"><button class="btn primary" onclick="calculateProfit()">Calculate profit</button></div>
    <div id="profitResult"></div>`;
}

function calculateProfit() {
  const sale = Number(saleTotal.value || 0);
  const costs = Number(feedCost.value || 0) + Number(labCost.value || 0) + Number(supplyCost.value || 0);
  profitResult.innerHTML = `<div class="qa-answer"><strong>Estimated profit:</strong> $${(sale - costs).toFixed(2)}<br>Total costs: $${costs.toFixed(2)}<br>This is a simple estimate before taxes, platform fees, emergency vet costs, and your time.</div>`;
}

async function loadBreederProfile() {
  if (currentUser && supabaseClient) {
    const { data, error } = await supabaseClient
      .from("breeder_profiles")
      .select("*")
      .eq("user_id", currentUser.id)
      .maybeSingle();
    if (error) throw error;
    if (data) {
      return {
        name: data.name,
        location: data.location,
        species: data.species,
        contact: data.contact,
        bio: data.bio,
        photo: data.photo,
        birdPhotos: data.bird_photos || [],
        publicProfile: data.public_profile !== false,
        source: "supabase"
      };
    }
  }
  return JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
}

async function breederProfile() {
  let profile = {};
  let profileLoadError = "";
  document.getElementById("app").innerHTML = `<section class="wrap"><div class="tool-panel"><h2>Loading breeder profile...</h2><p>Checking Supabase profile storage.</p></div></section>`;
  try {
    profile = await loadBreederProfile();
  } catch (error) {
    profileLoadError = error.message || "Could not load breeder profile from Supabase.";
    profile = JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
  }
  window.flCurrentBreederProfile = profile;
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <h2>Create your breeder profile</h2>
      <p>Let other breeders know who you are, what species you work with, and how they can connect with you.</p>
      <p>${currentUser ? `Signed in as ${currentUser.email}. Your breeder profile saves online.` : "Guest mode: sign in to save and publish your breeder profile online."}</p>
      <div class="tool-panel">
        <div class="profile-editor-head">
          <div class="avatar profile-avatar">${profile.photo ? `<img src="${profile.photo}" alt="">` : "🦜"}</div>
          <div>
            <h3>${profile.name || "Your breeder profile"}</h3>
            <p>${profile.location || "Add your location"} • ${profile.species || "Add species you breed"}</p>
          </div>
        </div>
        ${profileLoadError ? `<div class="qa-answer">Supabase note: ${profileLoadError}<br>Make sure you ran the Step 4 Breeder Profile SQL in Supabase.</div>` : ""}
        <div class="form-grid">
          <input id="breederName" placeholder="Breeder name / aviary name" value="${profile.name || ""}">
          <input id="breederLocation" placeholder="City, state" value="${profile.location || ""}">
          <input id="breederSpecies" placeholder="Species you breed" value="${profile.species || ""}">
          <input id="breederContact" placeholder="Contact or social link" value="${profile.contact || ""}">
          <label>Profile picture<input id="breederPhoto" type="file" accept="image/*"></label>
          <label>Bird pictures for profile gallery<input id="birdGalleryPhotos" type="file" accept="image/*" multiple></label>
        </div>
        <label class="privacy-toggle"><input id="breederPublic" type="checkbox" ${profile.publicProfile === false ? "" : "checked"}> Show my breeder profile in the Community directory</label>
        <textarea id="breederBio" placeholder="Short bio, goals, and responsible breeding notes">${profile.bio || ""}</textarea>
        <div class="bird-gallery-preview">${(profile.birdPhotos || []).map(src => `<img src="${src}" alt="Bird profile upload">`).join("")}</div>
        ${(profile.birdPhotos || []).length ? `<button class="btn ghost" onclick="clearBirdGallery()">Clear bird gallery</button>` : ""}
        <div class="actions"><button class="btn primary" onclick="saveBreederProfile()">Save profile</button><a class="btn ghost" href="#community">View community</a></div>
        <div id="profileSaveStatus"></div>
      </div>
    </section>`;
}

async function saveBreederProfile() {
  const profileStatus = document.getElementById("profileSaveStatus");
  profileStatus.innerHTML = `<div class="qa-answer">Saving profile and uploading pictures...</div>`;
  const existing = window.flCurrentBreederProfile || JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
  const profile = {
    ...existing,
    name: breederName.value || "Featherline Breeder",
    location: breederLocation.value,
    species: breederSpecies.value,
    contact: breederContact.value,
    bio: breederBio.value,
    publicProfile: document.getElementById("breederPublic")?.checked !== false
  };
  const file = document.getElementById("breederPhoto").files[0];
  const galleryFiles = [...document.getElementById("birdGalleryPhotos").files].slice(0, 8);
  const finish = async () => {
    localStorage.setItem("fl_breeder_profile", JSON.stringify(profile));
    if (currentUser && supabaseClient) {
      const { error } = await supabaseClient
        .from("breeder_profiles")
        .upsert({
          user_id: currentUser.id,
          name: profile.name,
          location: profile.location,
          species: profile.species,
          contact: profile.contact,
          bio: profile.bio,
          photo: profile.photo || "",
          bird_photos: profile.birdPhotos || [],
          public_profile: profile.publicProfile,
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
      if (error) {
        profileStatus.innerHTML = `<div class="qa-answer">Could not save breeder profile online: ${error.message}<br>Make sure you ran the Step 4 Breeder Profile SQL in Supabase.</div>`;
        return;
      }
    }
    const saveType = currentUser && supabaseClient ? "Breeder profile saved online. Public profiles can now appear in Community search." : "Profile saved on this device. Sign in to publish it in the Community directory.";
    document.getElementById("profileSaveStatus").innerHTML = `<div class="qa-answer">${saveType}</div>`;
    setTimeout(breederProfile, 600);
  };
  const saveGallery = async () => {
    if (!galleryFiles.length) return await finish();
    try {
      const images = await Promise.all(galleryFiles.map(file => getPhotoUrl(file, "profile-photos")));
      profile.birdPhotos = [...(profile.birdPhotos || []), ...images].slice(0, 8);
      await finish();
    } catch (error) {
      profileStatus.innerHTML = `<div class="qa-answer">${error.message}<br>Make sure you ran the Step 3 Storage SQL in Supabase.</div>`;
    }
  };
  if (file) {
    try {
      profile.photo = await getPhotoUrl(file, "profile-photos");
      saveGallery();
    } catch (error) {
      profileStatus.innerHTML = `<div class="qa-answer">${error.message}<br>Make sure you ran the Step 3 Storage SQL in Supabase.</div>`;
    }
  } else saveGallery();
}

function readFileAsDataUrl(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

async function getPhotoUrl(file, bucket = "bird-photos") {
  if (!file) return "";
  if (currentUser && supabaseClient) {
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
    const path = `${currentUser.id}/${Date.now()}-${safeName}`;
    const { error } = await supabaseClient.storage.from(bucket).upload(path, file, {
      cacheControl: "3600",
      upsert: true
    });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);
    const { data } = supabaseClient.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
  return readFileAsDataUrl(file);
}

async function clearBirdGallery() {
  const profile = JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
  profile.birdPhotos = [];
  localStorage.setItem("fl_breeder_profile", JSON.stringify(profile));
  if (currentUser && supabaseClient) {
    await supabaseClient
      .from("breeder_profiles")
      .update({ bird_photos: [], updated_at: new Date().toISOString() })
      .eq("user_id", currentUser.id);
  }
  breederProfile();
}

async function loadCommunityBreeders() {
  const localProfile = JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
  const sampleBreeders = [
    { name: localProfile.name || "Your breeder profile", location: localProfile.location || "Add your location", species: localProfile.species || "Create your profile first", contact: localProfile.contact || "Not listed", bio: localProfile.bio || "Use the profile page to introduce your aviary.", photo: localProfile.photo, birdPhotos: localProfile.birdPhotos || [], sample: true },
    { name: "Rio Valley Conures", location: "Texas", species: "Green Cheek Conures, Sun Conures", contact: "Message request", bio: "Focused on record keeping, healthy pairings, and clear genetics notes.", sample: true },
    { name: "Bright Nest Aviary", location: "United States", species: "Cockatiels, Budgies, Lovebirds", contact: "Message request", bio: "Open to connecting with breeders who track splits and DNA records.", sample: true },
    { name: "Coastal Hookbills", location: "Florida", species: "Indian Ringnecks, Quakers", contact: "Message request", bio: "Interested in turquoise, pallid, cinnamon, opaline, and clean pair records.", sample: true },
    { name: "Prairie Song Aviary", location: "Oklahoma", species: "Canaries, Finches", contact: "Message request", bio: "Small bird breeder focused on band records, nest notes, and chick growth tracking.", sample: true }
  ];
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from("breeder_profiles")
      .select("id, user_id, name, location, species, contact, bio, photo, bird_photos, updated_at")
      .eq("public_profile", true)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    const realBreeders = (data || []).map(row => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      location: row.location || "Location not listed",
      species: row.species || "Species not listed",
      contact: row.contact || "Message request",
      bio: row.bio || "No breeder bio yet.",
      photo: row.photo,
      birdPhotos: row.bird_photos || [],
      sample: false
    }));
    return realBreeders.length ? realBreeders : sampleBreeders;
  }
  return sampleBreeders;
}

async function community() {
  document.getElementById("app").innerHTML = `<section class="wrap"><div class="tool-panel"><h2>Loading community...</h2><p>Checking public breeder profiles.</p></div></section>`;
  let communityNote = "";
  let sampleBreeders = [];
  try {
    sampleBreeders = await loadCommunityBreeders();
  } catch (error) {
    communityNote = `Could not load live breeder profiles: ${error.message}. Make sure you ran the Step 4 Breeder Profile SQL in Supabase. Showing starter examples for now.`;
    const profile = JSON.parse(localStorage.getItem("fl_breeder_profile") || "{}");
    sampleBreeders = [
      { name: profile.name || "Your breeder profile", location: profile.location || "Add your location", species: profile.species || "Create your profile first", contact: profile.contact || "Not listed", bio: profile.bio || "Use the profile page to introduce your aviary.", photo: profile.photo, birdPhotos: profile.birdPhotos || [], sample: true },
      { name: "Rio Valley Conures", location: "Texas", species: "Green Cheek Conures, Sun Conures", contact: "Message request", bio: "Focused on record keeping, healthy pairings, and clear genetics notes.", sample: true },
      { name: "Bright Nest Aviary", location: "United States", species: "Cockatiels, Budgies, Lovebirds", contact: "Message request", bio: "Open to connecting with breeders who track splits and DNA records.", sample: true }
    ];
  }
  window.flCommunityBreeders = sampleBreeders;
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <h2>Connect with breeders</h2>
      <p>Create a breeder profile, browse public breeder cards, and search by species, location, or breeder name.</p>
      ${communityNote ? `<div class="qa-answer">${communityNote}</div>` : ""}
      <div class="tool-panel community-search-panel">
        <label>Search breeders
          <input id="communitySearch" placeholder="Search by breeder name, species, location, mutation, or contact..." oninput="filterCommunity()">
        </label>
        <p id="communityCount" class="muted"></p>
      </div>
      <div class="actions"><a class="btn primary" href="#profile">Create / edit profile</a><a class="btn ghost" href="#tools">Bird profiles</a><a class="btn ghost" href="#messages">Inbox</a></div>
      <div id="messageComposer"></div>
      <div id="communityResults" class="profile-list community-list"></div>
    </section>`;
  renderCommunity(sampleBreeders);
}

function renderCommunity(breeders) {
  document.getElementById("communityCount").textContent = `${breeders.length} breeder${breeders.length === 1 ? "" : "s"} found`;
  document.getElementById("communityResults").innerHTML = breeders.length
    ? breeders.map(b => `<div class="card breeder-card"><div class="profile-editor-head"><div class="avatar">${b.photo ? `<img src="${b.photo}" alt="">` : "🦜"}</div><div><h3>${b.name}</h3><p>${b.location}</p></div></div><p><strong>Species:</strong> ${b.species}<br><strong>Contact:</strong> ${b.contact}</p><p>${b.bio}</p><button class="btn ghost" onclick="alert('Messaging will activate when live Supabase accounts are connected.')">Request connection</button></div>`).join("")
    : `<div class="card"><h3>No breeders found</h3><p>Try searching a species, state, mutation name, or breeder name.</p></div>`;
}

function filterCommunity() {
  const term = document.getElementById("communitySearch").value.toLowerCase().trim();
  const breeders = window.flCommunityBreeders || [];
  const filtered = breeders.filter(b => `${b.name} ${b.location} ${b.species} ${b.contact} ${b.bio}`.toLowerCase().includes(term));
  renderCommunity(filtered);
}

function renderCommunity(breeders) {
  document.getElementById("communityCount").textContent = `${breeders.length} breeder${breeders.length === 1 ? "" : "s"} found`;
  document.getElementById("communityResults").innerHTML = breeders.length
    ? breeders.map(b => breederCommunityCard(b)).join("")
    : `<div class="card"><h3>No breeders found</h3><p>Try searching a species, state, mutation name, or breeder name.</p></div>`;
}

function breederCommunityCard(b) {
  const gallery = (b.birdPhotos || []).length
    ? `<div class="bird-gallery-mini">${b.birdPhotos.slice(0, 4).map(src => `<img src="${src}" alt="Bird">`).join("")}</div>`
    : "";
  return `<div class="card breeder-card"><div class="profile-editor-head"><div class="avatar">${b.photo ? `<img src="${b.photo}" alt="">` : "🦜"}</div><div><h3>${b.name}</h3><p>${b.location}</p></div></div><p><strong>Species:</strong> ${b.species}<br><strong>Contact:</strong> ${b.contact}</p><p>${b.bio}</p>${gallery}<button class="btn ghost" onclick="alert('Messaging will activate when live Supabase accounts are connected.')">Request connection</button></div>`;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function breederCommunityCard(b) {
  const gallery = (b.birdPhotos || []).length
    ? `<div class="bird-gallery-mini">${b.birdPhotos.slice(0, 4).map(src => `<img src="${src}" alt="Bird">`).join("")}</div>`
    : "";
  return `<div class="card breeder-card">
    <div class="profile-editor-head">
      <div class="avatar">${b.photo ? `<img src="${b.photo}" alt="">` : "Bird"}</div>
      <div><h3>${escapeHtml(b.name)}</h3><p>${escapeHtml(b.location)}</p></div>
    </div>
    <p><strong>Species:</strong> ${escapeHtml(b.species)}<br><strong>Contact:</strong> ${escapeHtml(b.contact)}</p>
    <p>${escapeHtml(b.bio)}</p>
    ${gallery}
    ${breederMessageButton(b)}
  </div>`;
}

function breederMessageButton(b) {
  if (b.sample || !b.userId) return `<button class="btn ghost" onclick="alert('This is a starter example. Real breeder profiles can receive messages after they save a public profile.')">Request connection</button>`;
  if (!currentUser) return `<a class="btn ghost" href="#account">Sign in to message</a>`;
  if (b.userId === currentUser.id) return `<a class="btn ghost" href="#profile">Edit your profile</a>`;
  return `<button class="btn ghost" onclick="openMessageComposer('${b.userId}', '${encodeURIComponent(b.name)}')">Request connection</button>`;
}

function openMessageComposer(receiverId, encodedName) {
  const name = decodeURIComponent(encodedName || "breeder");
  const box = document.getElementById("messageComposer");
  if (!box) return;
  box.innerHTML = `
    <div class="tool-panel message-composer">
      <h3>Message ${escapeHtml(name)}</h3>
      <p class="muted">Send a short, respectful breeder connection request. Do not share sensitive payment or personal information.</p>
      <textarea id="messageBody" placeholder="Example: Hi, I saw your breeder profile and wanted to connect about conure genetics and record keeping."></textarea>
      <div class="actions">
        <button class="btn primary" onclick="sendBreederMessage('${receiverId}')">Send message</button>
        <button class="btn ghost" onclick="document.getElementById('messageComposer').innerHTML = ''">Cancel</button>
      </div>
      <div id="messageStatus"></div>
    </div>`;
  box.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function sendBreederMessage(receiverId) {
  const status = document.getElementById("messageStatus");
  if (!currentUser || !supabaseClient) {
    status.innerHTML = `<div class="qa-answer">Please sign in before messaging breeders.</div>`;
    return;
  }
  const body = document.getElementById("messageBody").value.trim();
  if (!body) {
    status.innerHTML = `<div class="qa-answer">Type a message first.</div>`;
    return;
  }
  status.innerHTML = `<div class="qa-answer compact-answer">Sending message...</div>`;
  const { error } = await supabaseClient.from("messages").insert({
    sender_id: currentUser.id,
    receiver_id: receiverId,
    body
  });
  if (error) {
    status.innerHTML = `<div class="qa-answer">Could not send message: ${error.message}<br>Make sure you ran the Step 5 Messages SQL in Supabase.</div>`;
    return;
  }
  status.innerHTML = `<div class="qa-answer">Message sent. You can view it in your Inbox.</div>`;
  setTimeout(() => location.hash = "#messages", 800);
}

async function loadMessages() {
  if (!currentUser || !supabaseClient) return [];
  const { data, error } = await supabaseClient
    .from("messages")
    .select("*")
    .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function messages() {
  const app = document.getElementById("app");
  if (!currentUser) {
    app.innerHTML = `
      <section class="wrap">
        <div class="tool-panel">
          <h2>Inbox</h2>
          <p>You need to sign in before sending or receiving breeder messages.</p>
          <a class="btn primary" href="#account">Sign in</a>
        </div>
      </section>`;
    return;
  }
  app.innerHTML = `<section class="wrap"><div class="tool-panel"><h2>Loading inbox...</h2><p>Checking your breeder messages.</p></div></section>`;
  let rows = [];
  let profiles = [];
  let inboxError = "";
  try {
    rows = await loadMessages();
    const ids = [...new Set(rows.flatMap(m => [m.sender_id, m.receiver_id]))];
    if (ids.length) {
      const { data } = await supabaseClient
        .from("breeder_profiles")
        .select("user_id, name, photo")
        .in("user_id", ids);
      profiles = data || [];
    }
  } catch (error) {
    inboxError = error.message || "Could not load messages.";
  }
  const profileMap = Object.fromEntries(profiles.map(p => [p.user_id, p]));
  app.innerHTML = `
    <section class="wrap">
      <div class="actions"><a class="btn ghost" href="#community">Back to community</a></div>
      <h2>Inbox</h2>
      <p>Messages are private between the sender and receiver.</p>
      <div id="messageComposer"></div>
      ${inboxError ? `<div class="qa-answer">Supabase note: ${inboxError}<br>Make sure you ran the Step 5 Messages SQL in Supabase.</div>` : ""}
      <div class="message-list">
        ${rows.length ? rows.map(m => messageCard(m, profileMap)).join("") : `<div class="card"><h3>No messages yet</h3><p>Go to Community and request a connection with another breeder.</p></div>`}
      </div>
    </section>`;
}

function messageCard(m, profileMap) {
  const sent = m.sender_id === currentUser.id;
  const otherId = sent ? m.receiver_id : m.sender_id;
  const other = profileMap[otherId] || {};
  const label = sent ? "Sent to" : "From";
  const unread = !sent && !m.read_at;
  return `<div class="card message-card ${unread ? "unread-message" : ""}">
    <div class="profile-editor-head">
      <div class="avatar">${other.photo ? `<img src="${other.photo}" alt="">` : "Bird"}</div>
      <div>
        <h3>${label}: ${escapeHtml(other.name || "Breeder")}</h3>
        <p>${new Date(m.created_at).toLocaleString()} ${unread ? "• New" : ""}</p>
      </div>
    </div>
    <p>${escapeHtml(m.body)}</p>
    <div class="mini-actions">
      ${!sent && !m.read_at ? `<button class="btn ghost small-btn" onclick="markMessageRead('${m.id}')">Mark read</button>` : ""}
      ${!sent ? `<button class="btn primary small-btn" onclick="openInboxReply('${m.sender_id}', '${encodeURIComponent(other.name || "Breeder")}')">Reply</button>` : ""}
      <button class="btn ghost small-btn danger-btn" onclick="deleteMessage('${m.id}')">Delete</button>
    </div>
  </div>`;
}

function openInboxReply(receiverId, encodedName) {
  openMessageComposer(receiverId, encodedName);
}

async function markMessageRead(id) {
  if (!supabaseClient) return;
  await supabaseClient
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("receiver_id", currentUser.id);
  messages();
}

async function deleteMessage(id) {
  if (!confirm("Delete this message from your inbox?")) return;
  if (!supabaseClient) return;
  await supabaseClient.from("messages").delete().eq("id", id);
  messages();
}

function birdCard(p) {
  return `<div class="bird-card"><div class="avatar">${p.photo ? `<img src="${p.photo}" alt="">` : "🦜"}</div><div><strong>${p.name}</strong><p>${p.species}<br>${p.mutation || "No mutations recorded"}</p></div></div>`;
}

function birdCard(p) {
  const storage = p.source === "supabase" ? "Saved online" : "Saved on this device";
  return `<div class="bird-card"><div class="avatar">${p.photo ? `<img src="${p.photo}" alt="">` : "ðŸ¦œ"}</div><div><strong>${p.name}</strong><p>${p.species}<br>${p.mutation || "No mutations recorded"}<br><span class="storage-chip">${storage}</span></p></div></div>`;
}

function birdCard(p) {
  const storage = p.source === "supabase" ? "Saved online" : "Saved on this device";
  return `<div class="bird-card" id="bird-${p.id}">
    <div class="avatar">${p.photo ? `<img src="${p.photo}" alt="">` : "Bird"}</div>
    <div class="bird-info">
      <strong>${p.name}</strong>
      <p>${p.species}<br>${p.mutation || "No mutations recorded"}<br><span class="storage-chip">${storage}</span></p>
      <div class="mini-actions">
        <button class="btn ghost small-btn" onclick="editBird('${p.id}')">Edit</button>
        <button class="btn ghost small-btn danger-btn" onclick="deleteBird('${p.id}')">Delete</button>
      </div>
    </div>
  </div>`;
}

async function editBird(id) {
  let profiles = [];
  try {
    profiles = await loadBirdProfiles();
  } catch (_error) {
    profiles = JSON.parse(localStorage.getItem("fl_profiles") || "[]").map((p, index) => ({ ...p, id: p.id || `local-${index}`, source: "local" }));
  }
  const p = profiles.find(x => String(x.id) === String(id));
  if (!p) return;
  const card = document.getElementById(`bird-${id}`);
  if (!card) return;
  card.classList.add("editing");
  card.innerHTML = `
    <div class="avatar">${p.photo ? `<img src="${p.photo}" alt="">` : "Bird"}</div>
    <div class="bird-edit-form">
      <input id="editName-${id}" value="${p.name || ""}" placeholder="Bird name">
      <select id="editSpecies-${id}">${species.map(s => `<option ${s === p.species ? "selected" : ""}>${s}</option>`).join("")}</select>
      <input id="editMutation-${id}" value="${p.mutation || ""}" placeholder="Mutations / splits">
      <label class="edit-photo-label">Replace photo<input id="editPhoto-${id}" type="file" accept="image/*"></label>
      <div class="mini-actions">
        <button class="btn primary small-btn" onclick="saveBirdEdit('${id}')">Save</button>
        <button class="btn ghost small-btn" onclick="tools()">Cancel</button>
      </div>
      <div id="editStatus-${id}"></div>
    </div>`;
}

async function saveBirdEdit(id) {
  const status = document.getElementById(`editStatus-${id}`);
  if (status) status.innerHTML = `<div class="qa-answer compact-answer">Saving changes...</div>`;
  const name = document.getElementById(`editName-${id}`).value || "Unnamed bird";
  const speciesValue = document.getElementById(`editSpecies-${id}`).value;
  const mutation = document.getElementById(`editMutation-${id}`).value;
  const file = document.getElementById(`editPhoto-${id}`).files[0];
  const profiles = await loadBirdProfiles().catch(() => JSON.parse(localStorage.getItem("fl_profiles") || "[]").map((p, index) => ({ ...p, id: p.id || `local-${index}`, source: "local" })));
  const current = profiles.find(p => String(p.id) === String(id)) || {};
  const save = async (photo = current.photo || "") => {
    if (current.source === "supabase" && currentUser && supabaseClient) {
      const { error } = await supabaseClient
        .from("bird_profiles")
        .update({ name, species: speciesValue, mutation, photo })
        .eq("id", id)
        .eq("user_id", currentUser.id);
      if (error) {
        if (status) status.innerHTML = `<div class="qa-answer">Could not update online: ${error.message}<br>Make sure the update policy from Step 2 SQL is installed.</div>`;
        return;
      }
    } else {
      const local = JSON.parse(localStorage.getItem("fl_profiles") || "[]");
      const index = local.findIndex((p, i) => String(p.id || `local-${i}`) === String(id));
      if (index >= 0) local[index] = { ...local[index], id: local[index].id || id, name, species: speciesValue, mutation, photo };
      localStorage.setItem("fl_profiles", JSON.stringify(local));
    }
    tools();
  };
  if (file) {
    try {
      const photoUrl = await getPhotoUrl(file, "bird-photos");
      save(photoUrl);
    } catch (error) {
      if (status) status.innerHTML = `<div class="qa-answer">${error.message}<br>Make sure you ran the Step 3 Storage SQL in Supabase.</div>`;
    }
  } else save();
}

async function deleteBird(id) {
  if (!confirm("Delete this bird profile?")) return;
  let profiles = [];
  try {
    profiles = await loadBirdProfiles();
  } catch (_error) {
    profiles = JSON.parse(localStorage.getItem("fl_profiles") || "[]").map((p, index) => ({ ...p, id: p.id || `local-${index}`, source: "local" }));
  }
  const current = profiles.find(p => String(p.id) === String(id));
  if (current?.source === "supabase" && currentUser && supabaseClient) {
    const { error } = await supabaseClient
      .from("bird_profiles")
      .delete()
      .eq("id", id)
      .eq("user_id", currentUser.id);
    if (error) {
      const status = document.getElementById("profileStatus");
      if (status) status.innerHTML = `<div class="qa-answer">Could not delete online: ${error.message}<br>Make sure the delete policy from Step 2 SQL is installed.</div>`;
      return;
    }
  } else {
    const local = JSON.parse(localStorage.getItem("fl_profiles") || "[]")
      .filter((p, index) => String(p.id || `local-${index}`) !== String(id));
    localStorage.setItem("fl_profiles", JSON.stringify(local));
  }
  tools();
}

async function addBird() {
  const status = document.getElementById("profileStatus");
  status.innerHTML = `<div class="qa-answer">Saving bird profile...</div>`;
  let profiles = [];
  try {
    profiles = await loadBirdProfiles();
  } catch (_error) {
    profiles = JSON.parse(localStorage.getItem("fl_profiles") || "[]");
  }
  if (!isPaid() && profiles.length >= FREE_BIRD_PROFILE_LIMIT) {
    status.innerHTML = paywall("You used your 5 free bird profiles.");
    return;
  }
  const file = document.getElementById("birdPhoto").files[0];
  const save = async (photo = "") => {
    const profile = { id: `local-${Date.now()}`, name: birdName.value || "Unnamed bird", species: birdSpecies.value, mutation: birdMutation.value, photo };
    if (currentUser && supabaseClient) {
      const { error } = await supabaseClient.from("bird_profiles").insert({
        user_id: currentUser.id,
        name: profile.name,
        species: profile.species,
        mutation: profile.mutation,
        photo: profile.photo
      });
      if (error) {
        status.innerHTML = `<div class="qa-answer">Could not save online: ${error.message}<br>Make sure you ran the Step 2 SQL in Supabase.</div>`;
        return;
      }
    } else {
      profiles.push(profile);
      localStorage.setItem("fl_profiles", JSON.stringify(profiles));
    }
    tools();
  };
  if (file) {
    try {
      const photoUrl = await getPhotoUrl(file, "bird-photos");
      save(photoUrl);
    } catch (error) {
      status.innerHTML = `<div class="qa-answer">${error.message}<br>Make sure you ran the Step 3 Storage SQL in Supabase.</div>`;
    }
  } else save();
}

function qa() {
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <h2>Breeder Q&A</h2>
      <p>Ask general questions about bird care, cage size, genetics terms, splits, clutches, nest boxes, and responsible breeding.</p>
      <div class="tool-panel">
        <textarea id="question" placeholder="Example: What cage size should I use for a breeding pair?"></textarea>
        <div class="actions"><button class="btn primary" onclick="answerQuestion()">Answer question</button></div>
        <div id="answer"></div>
      </div>
    </section>`;
}

function answerQuestion() {
  const q = question.value.toLowerCase();
  let ans = "Start with the bird’s species, age, health, and purpose. Keep records, avoid overcrowding, avoid close-related pairings, and contact an avian veterinarian for health concerns.";
  for (const key in careAnswers) if (q.includes(key)) ans = careAnswers[key];
  answer.innerHTML = `<div class="qa-answer">${ans}\n\nDisclaimer: This is general breeder education, not veterinary advice.</div>`;
}

function care() {
  document.getElementById("app").innerHTML = `
    <section class="wrap"><h2>Bird Care Library</h2>
      <p>Click any care guide to open details and species references.</p>
      <div class="grid">
      ${careGuides.map(x => `<a class="card tool-card-link" href="#care/${x.id}"><h3>${x.title}</h3><p>Beginner-friendly guidance with a safety-first breeder mindset.</p><span>Open guide →</span></a>`).join("")}
      </div>
    </section>`;
}

function careDetail(id) {
  const guide = careGuides.find(g => g.id === id) || careGuides[0];
  let content = "";
  if (id === "incubation") content = dataTable("Incubation days by species", incubationDays, "Typical days");
  else if (id === "weaning") content = dataTable("Weaning age by species", weaningAges, "Typical age");
  else if (id === "nest-box") content = `<h3>Nest box sizing basics</h3><p>Use species-appropriate boxes that allow parents to turn around safely without eggs rolling too far. Keep bedding clean, inspect chicks, and avoid disturbing pairs too much. Sizes below are common starting points, not a replacement for species-specific breeder or avian-vet guidance.</p>${dataTable("Nest box size reference", nestBoxSizes, "Common size")}`;
  else if (id === "hand-feeding") content = `<h3>Hand feeding basics</h3><p>Hand feeding requires training, correct formula temperature, clean equipment, weight tracking, and an emergency plan. Never feed a cold chick. Watch for aspiration, slow crop, dehydration, and weakness.</p>`;
  else if (id === "cage") content = `<h3>Safe cage setup</h3><p>Use large rectangular cages/aviaries, safe bar spacing, multiple perch textures, clean dishes, good ventilation, and room for the nest box without crowding. Avoid toxic metals, fumes, unsafe toys, and overcrowding.</p>`;
  else if (id === "inbreeding") content = `<h3>Avoiding inbreeding</h3><p>Track parentage and avoid close relatives unless working under a serious conservation or expert line-breeding plan. Inbreeding can concentrate weak fertility, deformities, immune issues, and poor chick survival.</p>`;
  else if (id === "warning-signs") content = `<h3>Baby bird health warning signs</h3><p>Urgent signs include cold chick, empty or sour crop, labored breathing, aspiration, severe weight loss, dehydration, weakness, bleeding, splayed legs, or parents attacking chicks. Contact an avian veterinarian or experienced mentor quickly.</p>`;
  else if (id === "season") content = `<h3>Breeding season</h3><p>Season depends on species, environment, daylight, diet, and condition. Responsible breeders prioritize adult recovery and do not force repeated clutches.</p>`;
  else content = `<h3>Record keeping</h3><p>Track hatch dates, band numbers, DNA results, parent mutations/splits, weights, clutch outcomes, buyer info, and health notes. Good records make genetics predictions better over time.</p>`;
  document.getElementById("app").innerHTML = `<section class="wrap"><div class="actions"><a class="btn ghost" href="#care">← Back to care</a></div><h2>${guide.title}</h2><div class="tool-panel">${content}</div></section>`;
}

function account() {
  const app = document.getElementById("app");
  if (!authReady && !authError) {
    app.innerHTML = `<section class="wrap"><div class="tool-panel"><h2>Loading account...</h2><p>Connecting to Supabase.</p></div></section>`;
    return;
  }
  if (authError) {
    app.innerHTML = `
      <section class="wrap">
        <div class="tool-panel account-panel">
          <h2>Account setup needed</h2>
          <p>Supabase login could not start yet.</p>
          <div class="qa-answer">${authError}</div>
          <p class="muted">Check Netlify environment variables and make sure SUPABASE_URL and SUPABASE_ANON_KEY are saved, then redeploy.</p>
        </div>
      </section>`;
    return;
  }
  if (currentUser) {
    app.innerHTML = `
      <section class="wrap">
        <div class="tool-panel account-panel">
          <div class="eyebrow">Featherline account</div>
          <h2>You are signed in</h2>
          <p><strong>Email:</strong> ${currentUser.email}</p>
          <p class="muted">This is step one: real Supabase login. Next we can save bird profiles and paid access to this account.</p>
          <div class="account-summary-grid">
            <div><strong>Account ID</strong><span>${currentUser.id}</span></div>
            <div><strong>Email confirmed</strong><span>${currentUser.email_confirmed_at ? "Yes" : "Pending"}</span></div>
          </div>
          <div class="actions">
            <button class="btn primary" onclick="signOutUser()">Log out</button>
            <a class="btn ghost" href="#profile">Edit breeder profile</a>
          </div>
        </div>
      </section>`;
    return;
  }
  app.innerHTML = `
    <section class="wrap">
      <div class="tool-panel account-panel">
        <div class="eyebrow">Member login</div>
        <h2>Create or access your Featherline account</h2>
        <p>Use email and password. After this, we can connect saved birds, paid status, photos, and messaging to each breeder account.</p>
        <div class="account-form-grid">
          <label>Email<input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com"></label>
          <label>Password<input id="authPassword" type="password" autocomplete="current-password" placeholder="At least 6 characters"></label>
        </div>
        <div class="actions">
          <button class="btn primary" onclick="signInUser()">Log in</button>
          <button class="btn ghost" onclick="signUpUser()">Create account</button>
        </div>
        <div id="authMessage" class="auth-message"></div>
      </div>
    </section>`;
}

function authFormValues() {
  return {
    email: document.getElementById("authEmail")?.value.trim(),
    password: document.getElementById("authPassword")?.value
  };
}

function setAuthMessage(message, isError = false) {
  const box = document.getElementById("authMessage");
  if (!box) return;
  box.textContent = message;
  box.className = `auth-message ${isError ? "error" : "success"}`;
}

async function signUpUser() {
  if (!supabaseClient) return setAuthMessage("Supabase is not connected yet.", true);
  const { email, password } = authFormValues();
  if (!email || !password) return setAuthMessage("Enter an email and password first.", true);
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${location.origin}/#account` }
  });
  if (error) return setAuthMessage(error.message, true);
  if (data.user && !data.session) return setAuthMessage("Account created. Check your email to confirm, then log in.");
  currentUser = data.user || null;
  updateAuthStatus();
  account();
}

async function signInUser() {
  if (!supabaseClient) return setAuthMessage("Supabase is not connected yet.", true);
  const { email, password } = authFormValues();
  if (!email || !password) return setAuthMessage("Enter your email and password first.", true);
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) return setAuthMessage(error.message, true);
  currentUser = data.user || null;
  updateAuthStatus();
  account();
}

async function signOutUser() {
  if (supabaseClient) await supabaseClient.auth.signOut();
  currentUser = null;
  updateAuthStatus();
  account();
}

function billing() {
  const usage = getUsage();
  const planStatus = accountPaid
    ? `Full Access active on this account${accountSubscription?.status ? ` (${accountSubscription.status})` : ""}`
    : usage.paid
      ? "Full Access active on this device"
      : "Free plan";
  const periodText = accountSubscription?.current_period_end
    ? `<p class="muted">Current billing period ends: ${new Date(accountSubscription.current_period_end).toLocaleDateString()}</p>`
    : "";
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <h2>Choose your plan</h2>
      <div class="grid">
        <div class="card"><h3>Free</h3><p class="price">$0</p><p>15 genetics calculations and 5 bird profiles.</p></div>
        <div class="card"><h3>Full Access</h3><p class="price">$8.99/mo</p><p>Unlimited calculations, unlimited bird profiles, full breeder tools, and future account features.</p><button class="btn primary" data-checkout-button onclick="startCheckout()">Upgrade with Stripe</button></div>
      </div>
      <div class="card billing-management">
        <div class="eyebrow">Billing management</div>
        <h3>${planStatus}</h3>
        ${periodText}
        <p>Need to cancel a trial, cancel your subscription, or ask about a charge? Use the buttons below. Cancellation requests should include the email used at checkout.</p>
        <div class="actions">
          <button class="btn ghost danger-btn" data-portal-button onclick="openCustomerPortal()">Manage billing in Stripe</button>
          <button class="btn ghost danger-btn" onclick="cancelTrialOrSubscription()">Email cancel request</button>
          <button class="btn ghost" onclick="requestBillingHelp()">Billing help</button>
          <button class="btn ghost" onclick="turnOffLocalAccess()">Turn off local Full Access</button>
        </div>
        <p class="muted">Note: Stripe handles real card billing. If your subscription is active, use “Manage billing in Stripe” to cancel, update card, or view invoices.</p>
      </div>
      <div class="card access-card">
        <h3>Have an access code?</h3>
        <p>Enter a code from Featherline Genetics to unlock access without checkout.</p>
        <div class="access-code-row">
          <input id="accessCodeInput" placeholder="Enter access code">
          <button class="btn ghost" onclick="applyAccessCode()">Apply code</button>
        </div>
        <div id="accessCodeMessage" class="inline-message"></div>
      </div>
    </section>`;
}

function billingEmailUrl(subject, body) {
  const email = currentUser?.email || "";
  const fullBody = `${body}\n\nAccount email: ${email || "Please enter the email used at checkout"}\nWebsite: featherlinegenetics.com`;
  return `mailto:featherlinegenetics@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
}

function cancelTrialOrSubscription() {
  window.location.href = billingEmailUrl(
    "Cancel my Featherline Genetics subscription",
    "Hi Featherline Genetics,\n\nPlease cancel my trial/subscription and stop future billing."
  );
}

function requestBillingHelp() {
  window.location.href = billingEmailUrl(
    "Featherline Genetics billing help",
    "Hi Featherline Genetics,\n\nI need help with billing."
  );
}

function turnOffLocalAccess() {
  const confirmed = confirm("Turn off Full Access on this browser/device? This does not cancel a real Stripe subscription.");
  if (!confirmed) return;
  const usage = getUsage();
  usage.paid = false;
  setUsage(usage);
  alert("Local Full Access has been turned off on this device.");
  billing();
}

function legalPage(type) {
  const pages = {
    refunds: {
      title: "Refund policy",
      body: `
        <p>Featherline Genetics is a digital subscription service. If a customer is charged by mistake or cannot access the paid features after payment, they can contact support for help.</p>
        <p>Monthly subscriptions may be canceled at any time. Canceling stops future billing, but it does not automatically refund prior months already used.</p>
        <p>Refund requests are reviewed case by case. Approved refunds are returned to the original payment method through Stripe.</p>
        <p>For billing help, include the account email used at checkout and the date of the charge.</p>`
    },
    privacy: {
      title: "Privacy policy",
      body: `
        <p>Featherline Genetics collects basic account information such as email address, breeder profile details, bird profile records, uploaded profile images, and messages sent between users.</p>
        <p>This information is used to provide account login, breeder tools, community profiles, messaging, and subscription access.</p>
        <p>Payment details are handled by Stripe. Featherline Genetics does not store full card numbers.</p>
        <p>Users should avoid posting private home addresses, sensitive personal information, or medical details in public breeder profiles.</p>
        <p>To request account help or removal of profile information, contact support using the Contact page.</p>`
    },
    terms: {
      title: "Terms of service",
      body: `
        <p>Featherline Genetics is an educational breeder tool for record keeping, bird genetics estimates, care guidance, breeder profiles, and breeder-to-breeder messaging.</p>
        <p>Users are responsible for ethical breeding decisions, animal care, local laws, and accurate record keeping.</p>
        <p>Genetic predictions are estimates based on known inheritance patterns. Actual results can vary. For health concerns, consult an avian veterinarian.</p>
        <p>Do not use the community or messaging tools for scams, harassment, illegal animal sales, unsafe care advice, or misleading claims.</p>
        <p>Featherline Genetics may limit, remove, or restrict accounts that abuse the platform or create safety concerns.</p>`
    }
  };
  const page = pages[type] || pages.terms;
  document.getElementById("app").innerHTML = `
    <section class="wrap legal-page">
      <div class="card">
        <div class="eyebrow">Launch policy</div>
        <h2>${page.title}</h2>
        ${page.body}
        <div class="disclaimer-box">
          <strong>Important disclaimer:</strong> Genetic predictions are estimates based on known inheritance patterns. Actual results can vary. For health concerns, consult an avian veterinarian.
        </div>
      </div>
    </section>`;
}

function contactPage() {
  document.getElementById("app").innerHTML = `
    <section class="wrap legal-page">
      <div class="card">
        <div class="eyebrow">Support</div>
        <h2>Contact Featherline Genetics</h2>
        <p>Use this page for billing help, account help, refund questions, breeder profile issues, or reporting a community/messaging concern.</p>
        <div class="info-list">
          <div><strong>Support email:</strong> <a href="mailto:featherlinegenetics@gmail.com">featherlinegenetics@gmail.com</a></div>
          <div><strong>Website:</strong> <a href="https://featherlinegenetics.com">featherlinegenetics.com</a></div>
          <div><strong>Billing:</strong> Include the email used at checkout and the date of the Stripe charge.</div>
        </div>
        <p class="muted">If you do not have this email set up yet, create it through your domain/email provider before launch, or change the address here to the email you want customers to use.</p>
      </div>
    </section>`;
}

function accessCodePage() {
  document.getElementById("app").innerHTML = `
    <section class="wrap legal-page">
      <div class="card">
        <div class="eyebrow">Private access</div>
        <h2>Enter access code</h2>
        <p>If Featherline Genetics gave you a free access code, enter it below to unlock Full Access without checkout.</p>
        <div class="access-code-row">
          <input id="accessCodeInput" placeholder="Enter access code">
          <button class="btn primary" onclick="applyAccessCode()">Unlock access</button>
        </div>
        <div id="accessCodeMessage" class="inline-message"></div>
        <p class="muted">Owner code: ${TESTER_ACCESS_CODE}</p>
      </div>
    </section>`;
}

function applyAccessCode() {
  const input = document.getElementById("accessCodeInput");
  const message = document.getElementById("accessCodeMessage");
  const code = (input?.value || "").trim().toUpperCase();
  if (code === TESTER_ACCESS_CODE) {
    const usage = getUsage();
    usage.paid = true;
    setUsage(usage);
    if (message) {
      message.textContent = "Access unlocked. You now have Full Access on this device.";
      message.classList.add("success-message");
    }
    setTimeout(() => { location.hash = "#tools"; }, 900);
    return;
  }
  if (message) {
    message.textContent = "That code did not work. Check spelling or contact Featherline Genetics.";
    message.classList.remove("success-message");
  }
}

async function checkoutSuccess() {
  const usage = getUsage();
  usage.paid = true;
  setUsage(usage);
  await loadAccountSubscription();
  document.getElementById("app").innerHTML = `
    <section class="wrap">
      <div class="success-panel">
        <div class="eyebrow">Payment successful</div>
        <h2>Full Access unlocked</h2>
        <p>Full Access is unlocked. Stripe may take a few seconds to sync the subscription to your Featherline account; refresh Billing if you do not see account status immediately.</p>
        <div class="actions">
          <a class="btn primary" href="#calculator">Go to calculator</a>
          <a class="btn ghost" href="#tools">Open breeder tools</a>
          <a class="btn ghost" href="#billing">Check billing status</a>
        </div>
      </div>
    </section>`;
}

function paywall(message) {
  return `<div class="paywall"><h3>${message}</h3><p>Upgrade to Full Access for $8.99/month to continue.</p><button class="btn primary" data-checkout-button onclick="startCheckout()">Upgrade with Stripe</button></div>`;
}

function lockedToolPaywall(toolName) {
  return `
    <div class="locked-panel">
      <div class="lock-icon">🔒</div>
      <div class="eyebrow">Full Access tool</div>
      <h2>${toolName} is locked</h2>
      <p>You can’t get past this section on the free plan. Free users can use 5 bird profiles, the hatch date calculator, and the band size chart. Upgrade to unlock breeder records, lab tools, DNA records, chick growth, clutch tracking, pair records, and profit tools.</p>
      <div class="actions">
        <button class="btn primary" data-checkout-button onclick="startCheckout()">Unlock full access for $8.99/mo</button>
        <a class="btn ghost" href="#tools">Back to free tools</a>
      </div>
    </div>`;
}

window.addEventListener("hashchange", page);
page();
initSupabaseAuth();
