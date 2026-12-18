import './app.css';
import './widgets/widgets.css';

import { setState } from './core/store.js';
import { watchHealth } from './core/api.js';
import { Brand, PresetPicker, LineLegend, ResultsLog } from './components/Sidebar/Sidebar.js';
import { Compare } from './components/Compare/Compare.js';
import { AlgorithmsDrawer } from './components/AlgorithmsDrawer/AlgorithmsDrawer.js';
import { MapView } from './components/MapView/MapView.js';

const app = document.getElementById('app');

app.querySelector('.sidebar').append(Brand(), PresetPicker(), Compare(), LineLegend(), ResultsLog());
app.append(AlgorithmsDrawer());
MapView(app.querySelector('.map-wrap'));

watchHealth((online) => setState({ online }));
