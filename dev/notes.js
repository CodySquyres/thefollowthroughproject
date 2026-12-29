// Made-up notes, shown only on dev and tester, after any approved ones.
const SAMPLE_NOTES = [
  ["Keep going. I'm rooting for you.", "Maya"],
  ["You don't have to do it all today. Just the next bit.", "Theo"],
  ["To whoever needs it: you're allowed to begin again today.", ""],
  ["Starting is the hard part. You already did it.", "Rosa"],
  ["Ten minutes counts. Go do your ten minutes.", ""],
  ["Rest is part of it too. Come back tomorrow.", "June"],
  ["Say the dream out loud. Somebody will want to help.", "Priya"],
  ["I was scared the first day too. It gets lighter.", "Walt"],
  ["Somebody noticed you showing up. I promise.", ""],
  ["One page a day is still a book.", "Noor"],
  ["Be nervous. Go anyway.", "Eli"],
  ["You're closer than you were last week.", "Bea"],
  ["This one's a longer test note, so you can see how a full letter looks. If you're on your fourth try, good. That means you came back three times. Tell one person what you're working on and let them ask you about it every week. That was the missing piece for me. You're almost there.", "Marcus"],
  ["Small steps still move you forward.", "Ines"],
  ["I learned to swim at 52. It's not too late.", "Gloria"],
  ["Future you is already saying thank you.", ""],
  ["Ask for help. It's braver than it looks.", "Sam"],
  ["Bad week? You still get another Monday.", ""],
  ["Someone's proud of you, even if they forgot to say it.", "Harold"],
  ["Slow is fine. Stopped is fine too. Just start again.", "Kei"],
  ["You applied. That was the brave part.", "Dani"],
  ["Pick the guitar back up. It missed you.", "Leo"],
  ["Say yes to the thing you keep thinking about.", "Amara"],
  ["Nobody else can make what you're making.", ""],
  ["Text the friend. They'd love to hear from you.", "Tess"],
  ["It took me three years to fix one porch step. You're doing great.", "Frank"],
  ["You don't need it all figured out. Just show up.", ""],
  ["The first mile is the longest one. You've got this.", "Joy"],
  ["Drink some water. Then go do the thing.", "Olive"],
  ["Finish it badly. You can fix it later.", "Ben"]
].map(([message, name]) => ({ message, name }));

// Approved notes from the Sheet. Made-up ones follow on dev and tester, and never show on the live site.
async function loadNotes() {
  if (PREVIEW) return SAMPLE_NOTES;
  const answer = await (await fetch(SHEET_URL + '?messages=1')).json();
  if (!answer.ok) throw new Error('not loaded');
  return TESTING ? [...answer.messages, ...SAMPLE_NOTES] : answer.messages;
}
