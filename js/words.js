/* Common English words for the "real words" part of the text. Only words made
 * entirely of keys the student already knows are ever used. Lower case only;
 * capitals and punctuation are added by the text generator. */
(function (root) {
  "use strict";
  const WORDS = (
    "a add ads all as ask fad fall flask glad had half hall has hash jag lad lag lass " +
    "sad salad shall flag gas dash dad ash sash slash gal " +
    "lead lake like life idea did side said she he her here hide high fish dish desk sea seed see feel fill file " +
    "kid kids fed fee egg leg legs jail ideal shield field shed " +
    "red read run rug use user sure rule real rides ride rise hair fire free fur rush drag dear deer dress " +
    "the that this they then there these this their three tree try tired today yes yet yard type tiny style " +
    "stay sty dry fry try hurry kitty jet the city easy year " +
    "one on no not now new nine know none noon note nose open onion only other once own green grain train " +
    "rain brain end and send sing song long tonight north nothing into ten tent then " +
    "we was way water week window wind when what with will well word work world swim swan show snow " +
    "me my man men more most much milk mum many make mouse moon home time team same some summer " +
    "can cat car cold come cool cake cook club cube back bag bed big bird bite book box bus bit but " +
    "black blue brown bring best both bear because bank bell cloud catch clock crab coin " +
    "pen pet pig play plan park page paper pizza pink purple put stop top hop help happy push " +
    "very van vote visit voice have give live love five seven move over river silver " +
    "quick quiz quiet queen question six fox box next exit extra taxi mix fix " +
    "zoo zero zip lazy crazy size prize maze puzzle buzz pizza fuzzy frozen " +
    "about after again apple animal another beach boat bread chair class clean climb dinner " +
    "dolphin dream drink early earth eight enjoy every fast friend fruit funny garden ghost giant " +
    "great ground group guess heart horse house island jump just keep kind kitchen laugh learn " +
    "light little lunch music magic monkey morning mountain never night ocean orange party people " +
    "planet please pocket rabbit ready robot rocket round school shark short smile space sport " +
    "spring star storm story street strong sugar sunny table teacher thank think tiger today " +
    "tomato travel turtle under walk warm watch whale wheel white winter yellow young zebra"
  ).split(/\s+/).filter((w) => /^[a-z]+$/.test(w));
  const unique = Array.from(new Set(WORDS));
  if (typeof module === "object" && module.exports) module.exports = unique;
  else root.TypingWords = unique;
})(typeof globalThis !== "undefined" ? globalThis : this);
