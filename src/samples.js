/* Sample problems. The first is the app's own story; the others are textbook checks. */
(function (root) {
  var SAMPLES = [
    { id: "egypt", title: "Delta relief run (story)",
      blurb: "Three warehouses ship water pallets to four cities. Units are pallets, costs are EGP per pallet.",
      sources: ["Alexandria", "Port Said", "Suez"],
      dests: ["Cairo", "Tanta", "Mansoura", "Zagazig"],
      supply: [120, 80, 100], demand: [110, 60, 70, 60],
      cost: [[14, 8, 12, 16], [18, 13, 6, 9], [10, 17, 14, 7]] },
    { id: "taha", title: "Textbook 3 x 4 (balanced)",
      blurb: "Classic balanced example often used to compare the three methods.",
      sources: ["S1", "S2", "S3"], dests: ["D1", "D2", "D3", "D4"],
      supply: [15, 25, 10], demand: [5, 15, 15, 15],
      cost: [[10, 2, 20, 11], [12, 7, 9, 20], [4, 14, 16, 18]] },
    { id: "vam", title: "Textbook 3 x 4 (Vogel shines)",
      blurb: "A well known exercise where each method gives a different cost.",
      sources: ["S1", "S2", "S3"], dests: ["D1", "D2", "D3", "D4"],
      supply: [7, 9, 18], demand: [5, 8, 7, 14],
      cost: [[19, 30, 50, 10], [70, 30, 40, 60], [40, 8, 70, 20]] },
    { id: "unbal", title: "Unbalanced (needs a dummy)",
      blurb: "Supply is 75 and demand is 70, so a dummy destination takes the extra 5.",
      sources: ["F1", "F2", "F3"], dests: ["W1", "W2", "W3", "W4"],
      supply: [20, 30, 25], demand: [10, 25, 15, 20],
      cost: [[8, 6, 10, 9], [9, 12, 13, 7], [14, 9, 16, 5]] },
    { id: "degen", title: "Degenerate case",
      blurb: "Supply and demand run out together, so a zero allocation keeps m + n - 1 basic cells.",
      sources: ["A", "B", "C"], dests: ["X", "Y", "Z"],
      supply: [50, 40, 60], demand: [50, 40, 60],
      cost: [[3, 4, 6], [7, 3, 8], [6, 4, 5]] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = SAMPLES; else root.SAMPLES = SAMPLES;
})(this);
