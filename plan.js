import { supabase } from "./supabase-client.js";

// COPY: the messages guests see while using the Help Us Plan form. Edit the words inside the quotes.
// Where there are two versions, the first is for an invitation with one person, the second for two or more.
const PLAN_COPY = {
  searching: "Looking for your invitation…",
  lookupError: "We couldn’t look up that invitation right now. Please try again in a moment.",
  notFound: "Hmm, we couldn’t find you. Try your name exactly as it’s written on your save-the-date, or email us at katiefreddiewedding@gmail.com and we’ll help.",
  chooseInvitation: "Select your invitation to continue.",
  chooseButton: ["This is me →", "This is us →"],
  intro: ["Nothing here is final, so just tell us what you’re thinking.", "One answer for everyone on your invitation. Nothing here is final, so just tell us what you’re thinking."],
  alreadyAnswered: "Thanks, we already have your answers! If your plans change, just email us at ",
  saving: "Saving…",
  saveError: "We couldn’t save your answers. If you’ve already answered, email us at katiefreddiewedding@gmail.com.",
  confirmation: "Thank you! This helps us so much. Keep an eye out for your invitation and the RSVP.",
  submitButton: ["Send my answers", "Send our answers"],
  sentButton: "Answers sent ✓",
};

// COPY: the questions and their choices. Change the words, but leave each value: "..." as it is.
const QUESTIONS = [
  {
    name: "attending",
    question: "Are you planning to come?",
    choices: [
      { value: "yes", label: "Planning on it!" },
      { value: "unsure", label: "Not sure yet" },
      { value: "no", label: ["Sadly, I can’t make it", "Sadly, we can’t make it"] },
    ],
  },
  {
    name: "stay_overnight",
    question: "Would you want to stay overnight in Grand Beach?",
    choices: [
      { value: "yes", label: "Yes" },
      { value: "maybe", label: "Maybe" },
      { value: "no", label: ["No, I’ll head home that night", "No, we’ll head home that night"] },
    ],
    onlyIfComing: true,
  },
  {
    name: "coach_bus",
    question: "Would you take a coach bus to and from Chicago?",
    choices: [
      { value: "yes", label: "Yes" },
      { value: "maybe", label: "Maybe" },
      { value: "no", label: ["No, I’ll drive", "No, we’ll drive"] },
    ],
    onlyIfComing: true,
  },
];

// The greeting above the form: "Hi, {household nickname}!", or the guests' first names if there's no nickname.
function greeting(group) {
  const firstNames = group.guests.map((guest) => guest.first_name).filter(Boolean);
  const names = group.household_nickname
    || (firstNames.length > 1 ? `${firstNames.slice(0, -1).join(", ")} & ${firstNames.at(-1)}` : firstNames[0])
    || "there";
  return `Hi, ${names}!`;
}

// Picks the one-person or the two-or-more version of a message.
function forGroup(copy, group) {
  return Array.isArray(copy) ? copy[group.guests.length === 1 ? 0 : 1] : copy;
}

const searchForm = document.querySelector("#guest-search");
const searchMessage = document.querySelector("#search-message");
const householdResults = document.querySelector("#household-results");
const planEditor = document.querySelector("#plan-editor");

let searchedName = { first: "", last: "" };

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function displayName(guest) {
  return [guest.prefix, guest.first_name, guest.middle_name, guest.last_name, guest.suffix]
    .filter((part) => part && part.trim())
    .join(" ");
}

function groupGuests(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.match_key)) {
      groups.set(row.match_key, {
        household_id: row.household_id,
        household_nickname: row.household_nickname,
        household_last_name: row.household_last_name,
        answers: row.attending
          ? { attending: row.attending, stay_overnight: row.stay_overnight, coach_bus: row.coach_bus, notes: row.notes }
          : null,
        guests: [],
      });
    }
    groups.get(row.match_key).guests.push(row);
  }
  for (const group of groups.values()) {
    group.guests.sort((a, b) => Number(a.guest_id) - Number(b.guest_id));
  }
  return [...groups.values()];
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  householdResults.replaceChildren();
  planEditor.replaceChildren();
  searchMessage.textContent = PLAN_COPY.searching;

  const formData = new FormData(searchForm);
  searchedName = {
    first: formData.get("first_name").trim(),
    last: formData.get("last_name").trim(),
  };
  const { data, error } = await supabase.rpc("lookup_plan_survey", {
    p_first_name: searchedName.first,
    p_last_name: searchedName.last,
  });

  if (error) {
    searchMessage.textContent = PLAN_COPY.lookupError;
    console.error("Invitation lookup failed", error);
    return;
  }

  const groups = groupGuests(data ?? []);
  if (groups.length === 0) {
    searchMessage.textContent = PLAN_COPY.notFound;
    return;
  }
  if (groups.length === 1) {
    searchMessage.textContent = "";
    openGroup(groups[0]);
    return;
  }

  searchMessage.textContent = PLAN_COPY.chooseInvitation;
  for (const group of groups) {
    const card = makeElement("article", "household-choice");
    card.append(makeElement("h3", "", group.household_nickname || group.household_last_name || "Invitation"));
    card.append(makeElement("p", "", group.guests.map(displayName).join(" · ")));
    const choose = makeElement("button", "text-button", forGroup(PLAN_COPY.chooseButton, group));
    choose.type = "button";
    choose.addEventListener("click", () => openGroup(group));
    card.append(choose);
    householdResults.append(card);
  }
});

function openGroup(group) {
  householdResults.replaceChildren();
  planEditor.replaceChildren();

  const panel = makeElement("section", "guest-response-panel");
  panel.append(makeElement("h2", "", greeting(group)));
  panel.append(makeElement("p", "plan-names", group.guests.map(displayName).join(" · ")));

  // Already answered: show the answers, read-only, like the RSVP.
  if (group.answers) {
    const note = makeElement("p", "form-intro", PLAN_COPY.alreadyAnswered);
    const contactLink = makeElement("a", "", "katiefreddiewedding@gmail.com");
    contactLink.href = "mailto:katiefreddiewedding@gmail.com";
    note.append(contactLink, document.createTextNode("."));
    panel.append(note);
    const summary = makeElement("div", "plan-summary");
    for (const q of QUESTIONS) {
      const chosen = q.choices.find((choice) => choice.value === group.answers[q.name]);
      if (!chosen) continue;
      const row = makeElement("p", "submitted-response-line");
      row.append(makeElement("strong", "", `${q.question} `), document.createTextNode(forGroup(chosen.label, group)));
      summary.append(row);
    }
    panel.append(summary);
    planEditor.append(panel);
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  panel.append(makeElement("p", "form-intro", forGroup(PLAN_COPY.intro, group)));
  const form = makeElement("form", "plan-form");
  const followUps = [];

  for (const q of QUESTIONS) {
    const fieldset = makeElement("fieldset", "plan-question");
    fieldset.append(makeElement("legend", "", q.question));
    const options = makeElement("div", "plan-choices");
    for (const choice of q.choices) {
      const label = makeElement("label", "plan-choice");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = q.name;
      input.value = choice.value;
      label.append(input, makeElement("span", "", forGroup(choice.label, group)));
      options.append(label);
    }
    fieldset.append(options);
    form.append(fieldset);
    if (q.onlyIfComing) followUps.push(fieldset);
  }

  // The overnight and bus questions only matter for people who might come.
  function updateFollowUps() {
    const attending = form.querySelector('[name="attending"]:checked')?.value;
    const hide = attending === "no";
    for (const fieldset of followUps) {
      fieldset.hidden = hide;
      fieldset.querySelectorAll("input").forEach((input) => { input.required = !hide; });
    }
  }
  form.querySelectorAll('[name="attending"]').forEach((input) => {
    input.required = true;
    input.addEventListener("change", updateFollowUps);
  });
  updateFollowUps();

  const message = makeElement("p", "form-message");
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");
  const submit = makeElement("button", "button button-solid", forGroup(PLAN_COPY.submitButton, group));
  submit.type = "submit";
  form.append(message, submit);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = (name) => form.querySelector(`[name="${name}"]:checked`)?.value ?? null;
    const attending = value("attending");
    message.textContent = PLAN_COPY.saving;
    submit.disabled = true;

    const singleGuest = group.household_id === null || group.household_id === undefined;
    const { error } = await supabase.rpc("submit_plan_survey", {
      p_first_name: searchedName.first,
      p_last_name: searchedName.last,
      p_household_id: singleGuest ? null : group.household_id,
      p_guest_id: singleGuest ? group.guests[0].guest_id : null,
      p_attending: attending,
      p_stay_overnight: attending === "no" ? null : value("stay_overnight"),
      p_coach_bus: attending === "no" ? null : value("coach_bus"),
      p_notes: null,
    });

    if (error) {
      message.textContent = PLAN_COPY.saveError;
      console.error("Survey submission failed", error);
      submit.disabled = false;
      return;
    }
    message.textContent = PLAN_COPY.confirmation;
    submit.textContent = PLAN_COPY.sentButton;
    form.querySelectorAll("input, button").forEach((control) => { control.disabled = true; });
  });

  panel.append(form);
  planEditor.append(panel);
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}
