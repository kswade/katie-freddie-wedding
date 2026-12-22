import { supabase } from "./supabase-client.js";

// COPY: the messages guests see while using the RSVP form. Edit the words inside the quotes.
// Where there are two versions, the first is for an invitation with one person, the second for two or more.
const RSVP_COPY = {
  searching: "Looking for your invitation…",
  lookupError: "We couldn’t look up that invitation right now. Please try again in a moment.",
  notFound: "Hmm, we couldn’t find you. Try your name exactly as it’s written on your invitation, or email us at katiefreddiewedding@gmail.com and we’ll help.",
  chooseInvitation: "Select your invitation to continue.",
  saving: "Saving your responses…",
  saveError: "We couldn’t save this RSVP. If it has already been submitted, contact Katie & Freddie at katiefreddiewedding@gmail.com to request a change.",
  // After a reply is sent, one of these shows, depending on the wedding answers just sent:
  confirmationAllComing: "Thank you! Your RSVP is in, and we can’t wait to see you in Grand Beach.",
  confirmationNoneComing: "Thanks for letting us know. We’ll miss you, and we hope to celebrate with you soon!",
  confirmationSomeComing: "Thank you! Your RSVP is in. We’ll miss those who can’t make it, and we can’t wait to see everyone else in Grand Beach.",
  // The page shown once a reply is sent: its heading, and the line under the answers.
  doneHeading: "You’re all set!",
  doneNote: "You can close this page now. If anything changes, email us at ",
  chooseButton: ["This is me →", "This is us →"],
  replyIntro: ["Please reply below.", "Please reply for each person below. The rehearsal dinner question only shows up for those invited to it."],
  someReplied: "Some of you have already replied (those answers are below). Please reply for everyone else.",
  allReplied: ["You’ve already replied. If anything needs to change, just email us.", "Everyone here has already replied. If anything needs to change, just email us."],
  submitButton: ["Send my reply", "Send our reply"],
};

const searchForm = document.querySelector("#guest-search");
const searchMessage = document.querySelector("#search-message");
const householdResults = document.querySelector("#household-results");
const rsvpEditor = document.querySelector("#rsvp-editor");

let currentGroups = [];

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

function hasSavedRsvp(guest) {
  return guest.rsvp_id !== null && guest.rsvp_id !== undefined
    || typeof guest.wedding_rsvp === "boolean"
    || typeof guest.rehearsal_rsvp === "boolean"
    || Boolean(guest.dietary_restriction);
}

function groupGuests(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.match_key)) {
      groups.set(row.match_key, {
        match_key: row.match_key,
        household_id: row.household_id,
        household_nickname: row.household_nickname,
        household_last_name: row.household_last_name,
        envelope_names: row.envelope_names,
        guests: [],
      });
    }
    groups.get(row.match_key).guests.push(row);
  }
  // Show each household's guests in guest_id order.
  for (const group of groups.values()) {
    group.guests.sort((a, b) => Number(a.guest_id) - Number(b.guest_id));
  }
  return [...groups.values()];
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  householdResults.replaceChildren();
  rsvpEditor.replaceChildren();
  searchMessage.textContent = RSVP_COPY.searching;

  const formData = new FormData(searchForm);
  const { data, error } = await supabase.rpc("lookup_wedding_household", {
    p_first_name: formData.get("first_name").trim(),
    p_last_name: formData.get("last_name").trim(),
  });

  if (error) {
    searchMessage.textContent = RSVP_COPY.lookupError;
    console.error("Household lookup failed", error);
    return;
  }

  currentGroups = groupGuests(data ?? []);
  if (currentGroups.length === 0) {
    searchMessage.textContent = RSVP_COPY.notFound;
    return;
  }

  if (currentGroups.length === 1) {
    searchMessage.textContent = "";
    openGroup(currentGroups[0]);
    return;
  }
  searchMessage.textContent = RSVP_COPY.chooseInvitation;

  for (const group of currentGroups) {
    const card = makeElement("article", "household-choice");
    const heading = group.household_nickname || group.household_last_name || "Invitation";
    card.append(makeElement("h3", "", heading));
    card.append(makeElement("p", "", group.guests.map(displayName).join(" · ")));
    const choose = makeElement("button", "text-button", forGroup(RSVP_COPY.chooseButton, group));
    choose.type = "button";
    choose.addEventListener("click", () => openGroup(group));
    card.append(choose);
    householdResults.append(card);
  }
});

function openGroup(group) {
  householdResults.replaceChildren();
  rsvpEditor.replaceChildren();
  const submittedGuests = group.guests.filter(hasSavedRsvp);
  const pendingGuests = group.guests.filter((guest) => !hasSavedRsvp(guest));
  const form = makeElement("form", "guest-response-form");
  const panel = makeElement("section", "rsvp-form-panel guest-response-panel");
  panel.append(makeElement("h2", "", greeting(group)));
  const intro = submittedGuests.length === group.guests.length
    ? forGroup(RSVP_COPY.allReplied, group)
    : submittedGuests.length
      ? RSVP_COPY.someReplied
      : forGroup(RSVP_COPY.replyIntro, group);
  panel.append(makeElement("p", "form-intro", intro));

  for (const guest of group.guests) {
    if (hasSavedRsvp(guest)) {
      const submittedCard = makeElement("article", "guest-response-card submitted-guest-card");
      submittedCard.append(makeElement("h3", "", displayName(guest)));
      if (guest.rehearsal_invite) {
        appendResponseSummary(submittedCard, "Rehearsal dinner", attendanceLabel(guest.rehearsal_rsvp));
      }
      appendResponseSummary(submittedCard, "Wedding celebration", attendanceLabel(guest.wedding_rsvp));
      appendResponseSummary(submittedCard, "Dietary restrictions", guest.dietary_restriction || "None provided");

      const contactNote = makeElement("p", "submitted-note", "Already submitted. To request a change, contact Katie & Freddie at ");
      const contactLink = makeElement("a", "", "katiefreddiewedding@gmail.com");
      contactLink.href = "mailto:katiefreddiewedding@gmail.com";
      contactNote.append(contactLink, document.createTextNode("."));
      submittedCard.append(contactNote);
      panel.append(submittedCard);
      continue;
    }

    const guestCard = makeElement("fieldset", "guest-response-card");
    const legend = makeElement("legend", "", displayName(guest));

    const weddingLabel = makeElement("label", "", "Wedding celebration");
    const weddingSelect = makeResponseSelect("wedding_rsvp", true);
    weddingLabel.append(weddingSelect);

    let rehearsalLabel;
    if (guest.rehearsal_invite) {
      rehearsalLabel = makeElement("label", "", "Rehearsal dinner");
      const rehearsalSelect = makeResponseSelect("rehearsal_rsvp", true);
      rehearsalLabel.append(rehearsalSelect);
    }

    const dietaryLabel = makeElement("label", "dietary-field", "We will be serving dinner family-style. Please list any dietary restrictions and we’ll do our best to accommodate.");
    const dietaryInput = document.createElement("textarea");
    dietaryInput.name = "dietary_restriction";
    dietaryInput.rows = 2;
    dietaryInput.maxLength = 500;
    dietaryInput.placeholder = "Optional";
    dietaryInput.value = guest.dietary_restriction ?? "";
    dietaryLabel.append(dietaryInput);

    // Rehearsal dinner (when invited) comes first, then the wedding, then dietary notes.
    const fields = makeElement("div", "guest-fields");
    if (rehearsalLabel) fields.append(rehearsalLabel);
    fields.append(weddingLabel, dietaryLabel);
    guestCard.append(legend, fields);
    form.append(guestCard);
  }

  if (pendingGuests.length) {
    const message = makeElement("p", "form-message");
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");
    const submit = makeElement("button", "button", forGroup(RSVP_COPY.submitButton, group));
    submit.type = "submit";
    form.append(message, submit);
    panel.append(form);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = RSVP_COPY.saving;
      submit.disabled = true;

      const answerCards = [...form.querySelectorAll("fieldset.guest-response-card")];
      const answers = answerCards.map((card, index) => {
        const guest = pendingGuests[index];
        const wedding = card.querySelector('[name="wedding_rsvp"]').value;
        const rehearsal = card.querySelector('[name="rehearsal_rsvp"]')?.value ?? "";
        return {
          guest_id: guest.guest_id,
          wedding_rsvp: wedding === "true",
          rehearsal_rsvp: rehearsal === "" ? null : rehearsal === "true",
          dietary_restriction: card.querySelector('[name="dietary_restriction"]').value.trim() || null,
        };
      });

      const { error } = await supabase.rpc("submit_household_rsvp", {
        p_household_id: group.household_id,
        p_answers: answers,
      });

      if (error) {
        message.textContent = RSVP_COPY.saveError;
        console.error("RSVP submission failed", error);
        submit.disabled = false;
        return;
      }

      showDone(pendingGuests, answers);
    });
  }

  rsvpEditor.append(panel);
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function attendanceLabel(value) {
  if (value === true) return "Attending";
  if (value === false) return "Unable to attend";
  return "No response";
}

// Once a reply is sent: clear the search and the form, and show a thank-you with the answers just sent.
function showDone(guests, answers) {
  const coming = answers.filter((answer) => answer.wedding_rsvp).length;
  const thanks = coming === answers.length
    ? RSVP_COPY.confirmationAllComing
    : coming === 0
      ? RSVP_COPY.confirmationNoneComing
      : RSVP_COPY.confirmationSomeComing;

  const app = rsvpEditor.closest(".rsvp-app");
  for (const child of app.children) {
    if (child !== rsvpEditor) child.hidden = true;
  }
  // The "Questions?" box repeats the email line below the answers, so hide it too.
  const help = document.querySelector(".rsvp-help");
  if (help) help.hidden = true;

  const panel = makeElement("section", "rsvp-form-panel rsvp-done");
  const heading = makeElement("h2", "", RSVP_COPY.doneHeading);
  heading.tabIndex = -1;
  const message = makeElement("p", "big", thanks);
  message.setAttribute("role", "status");
  panel.append(heading, message);

  guests.forEach((guest, index) => {
    const answer = answers[index];
    const card = makeElement("article", "guest-response-card submitted-guest-card");
    card.append(makeElement("h3", "", displayName(guest)));
    if (guest.rehearsal_invite) {
      appendResponseSummary(card, "Rehearsal dinner", attendanceLabel(answer.rehearsal_rsvp));
    }
    appendResponseSummary(card, "Wedding celebration", attendanceLabel(answer.wedding_rsvp));
    appendResponseSummary(card, "Dietary restrictions", answer.dietary_restriction || "None provided");
    panel.append(card);
  });

  const note = makeElement("p", "done-note", RSVP_COPY.doneNote);
  const link = makeElement("a", "", "katiefreddiewedding@gmail.com");
  link.href = "mailto:katiefreddiewedding@gmail.com";
  note.append(link, document.createTextNode("."));
  panel.append(note);

  rsvpEditor.replaceChildren(panel);
  app.scrollIntoView({ behavior: "smooth", block: "start" });
  heading.focus({ preventScroll: true });
}

function appendResponseSummary(container, label, value) {
  const row = makeElement("p", "submitted-response-line");
  row.append(makeElement("strong", "", `${label}: `), document.createTextNode(value));
  container.append(row);
}

function makeResponseSelect(name, required) {
  const select = document.createElement("select");
  select.name = name;
  select.required = required;
  const choices = required
    ? [["", "Select a response"], ["true", "Will attend"], ["false", "Unable to attend"]]
    : [["", "No response / not invited"], ["true", "Will attend"], ["false", "Unable to attend"]];
  for (const [value, label] of choices) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
  return select;
}
