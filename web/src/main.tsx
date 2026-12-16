import { render } from 'preact';
import { App } from './App';
import { initPwa } from './lib/pwa';
import { takeShared } from './lib/share-target';
import './styles.css';

initPwa();
// a shared screenshot must be in place before the Redact page mounts
void takeShared().finally(() => render(<App />, document.getElementById('app')!));
