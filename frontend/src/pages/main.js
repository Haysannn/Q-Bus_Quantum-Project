// Steps 4 and 9: load both answers, then draw each section.
import { getProblem, getResults } from "../service/resultsService.js";
import { renderMap } from "../components/ProblemMap.js";
import { renderLineTable } from "../components/LineTable.js";
import { renderResultCards } from "../components/ResultCards.js";
import { renderHistogram } from "../components/Histogram.js";

function showError(err) {
  const box = document.getElementById("error");
  box.textContent = `Could not load data: ${err.message}`;
  box.hidden = false;
  console.error(err);
}

async function start() {
  try {
    const [problem, results] = await Promise.all([getProblem(), getResults()]);

    // Step 9: never let sample numbers look real
    document.getElementById("mock-banner").hidden = !results.mock;

    renderMap("map", problem);
    renderLineTable(document.getElementById("line-table"), problem);
    renderResultCards(document.getElementById("cards"), results);
    renderHistogram("histogram-chart", results, problem);
  } catch (err) {
    showError(err);
  }
}

start();
