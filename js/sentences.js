/* Real sentences for the optional Great White challenge. School-appropriate,
 * common English words. Sentences are picked at random and some are built
 * from parts, so the text is different every time. */
(function (root) {
  "use strict";
  const FIXED = [
    "The sun was hot, so we sat under a big tree.",
    "Can you see the boat near the island?",
    "It's time to pack up and go home.",
    "We have 12 new books in the class library.",
    "My dog likes to run on the beach every morning.",
    "Where did you put the red pen?",
    "The bus leaves at 8 and gets to school at 9.",
    "Please close the door when you come in.",
    "The whale swam slowly past the rocks.",
    "Our team won the game by 3 points.",
    "I think it will rain later today.",
    "She found a small crab under a rock.",
    "Do you want to play football at lunch?",
    "There are 7 days in a week and 12 months in a year.",
    "The library is quiet, so we read for an hour.",
    "We planted 5 tomato seeds in the school garden.",
    "My brother can swim faster than me.",
    "What is your favourite song?",
    "The shark turned around and swam away.",
    "Remember to bring your hat and a water bottle.",
    "It's my turn to feed the class fish.",
    "The moon was bright and the sky was clear.",
    "We need 4 more chairs for the visitors.",
    "Have you finished your science project yet?",
    "The kitchen smells like fresh bread.",
    "Our class went to the museum on Tuesday.",
    "The robot can draw a circle and a square.",
    "Turn left at the corner and walk to the park.",
    "My grandma makes the best pancakes.",
    "The train was late, so we waited for 20 minutes.",
  ];
  const WHO = ["My friend", "The teacher", "Our class", "A small dog", "My sister", "The team", "A tall giraffe",
    "The pilot", "Her brother", "My cousin", "The farmer", "A little bird", "The captain", "Our neighbour", "The new student"];
  const DID = ["walked to the beach", "found a blue shell", "ate a big lunch", "read a funny book", "painted a bright picture",
    "jumped into the pool", "planted a tree", "built a sandcastle", "wrote a short story", "climbed the hill",
    "made a paper plane", "fixed the old bike", "watched the clouds", "packed a picnic", "sang a happy song"];
  const WHEN = ["after school", "on Friday", "in the morning", "before dinner", "at the park", "last weekend",
    "during the holidays", "on a sunny day", "with a friend", "near the river"];
  const api = { FIXED, WHO, DID, WHEN };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TypingSentences = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
