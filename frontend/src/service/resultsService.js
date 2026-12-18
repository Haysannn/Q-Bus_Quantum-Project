import { getJSON, getStaticJSON } from "../shared/api/client.js";

export function getBusLines() {
  return getStaticJSON("../data/bus_lines.geojson");
}

export function getProblem() {
  return getJSON("/api/problem");
}

export function getResults() {
  return getJSON("/api/results");
}
