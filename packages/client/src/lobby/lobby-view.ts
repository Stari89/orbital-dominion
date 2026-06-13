import type { FactionChoice } from '@orbital-dominion/shared';

import { FACTION_OPTIONS, type LobbyState } from './lobby-state';

export interface LobbyActions {
  onCreate(name: string): void;
  onJoin(code: string, name: string): void;
  onSetRole(role: 'player' | 'spectator'): void;
  onSetFaction(faction: FactionChoice): void;
  onStart(): void;
  /** Invite a spectator to take over a vacated slot, by their index in `members`. */
  onInvite(index: number): void;
  onAcceptInvite(): void;
}

const NAME_KEY = 'orbital-dominion:name';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

function errorLine(text: string): HTMLParagraphElement {
  const p = el('p', { textContent: text });
  p.style.color = '#f88';
  return p;
}

/** Create the lobby root and return a render function driven by LobbyState. */
export function createLobbyView(actions: LobbyActions): { root: HTMLElement; render: (state: LobbyState) => void } {
  const root = el('div', { className: 'lobby' });
  root.style.cssText =
    'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-family:monospace;color:#cfe;background:#001018;z-index:10;';

  const render = (state: LobbyState): void => {
    if (state.screen === 'in-game') {
      root.style.display = 'none';
      return;
    }
    root.style.display = 'flex';
    root.replaceChildren();

    if (state.screen === 'menu') {
      const panel = el('div');
      const name = el('input', { placeholder: 'Your name', value: localStorage.getItem(NAME_KEY) ?? '' });
      const code = el('input', { placeholder: 'Room code', maxLength: 4 });
      const create = el('button', { textContent: 'Create room' });
      const join = el('button', { textContent: 'Join room' });
      create.onclick = () => {
        localStorage.setItem(NAME_KEY, name.value);
        actions.onCreate(name.value || 'Player');
      };
      join.onclick = () => {
        localStorage.setItem(NAME_KEY, name.value);
        actions.onJoin(code.value.toUpperCase(), name.value || 'Player');
      };
      panel.append(el('h1', { textContent: 'Orbital Dominion' }), name, el('br'), create, el('hr'), code, join);
      if (state.error) panel.append(errorLine(state.error));
      root.append(panel);
      return;
    }

    // waiting
    const panel = el('div');
    panel.append(
      el('h2', { textContent: `Room ${state.code ?? ''}` }),
      el('p', { textContent: 'Share this code with your opponent.' }),
    );

    const list = el('ul');
    state.members.forEach((m, index) => {
      const li = el('li', {
        textContent: `${m.name} — ${m.role}${m.role === 'player' ? ` (P${m.ownerId})` : ''}${m.connected ? '' : ' [disconnected]'}`,
      });
      // A player may invite a spectator (by their index) to fill a vacated slot.
      if (state.ownerId !== null && m.role === 'spectator') {
        const invite = el('button', { textContent: 'Invite' });
        invite.onclick = () => {
          actions.onInvite(index);
        };
        li.append(invite);
      }
      list.append(li);
    });
    panel.append(list);

    const playerSlotsFull = state.members.filter((m) => m.role === 'player').length >= state.capacity;
    const me = state.ownerId !== null ? state.members.find((m) => m.ownerId === state.ownerId) : undefined;
    const toPlayer = el('button', { textContent: 'Be a player', disabled: playerSlotsFull && me?.role !== 'player' });
    const toSpectator = el('button', { textContent: 'Spectate' });
    toPlayer.onclick = () => {
      actions.onSetRole('player');
    };
    toSpectator.onclick = () => {
      actions.onSetRole('spectator');
    };
    panel.append(toPlayer, toSpectator);

    if (me?.role === 'player') {
      const faction = el('select');
      for (const opt of FACTION_OPTIONS) {
        faction.append(
          el('option', { value: String(opt.value), textContent: opt.label, selected: me.faction === opt.value }),
        );
      }
      faction.onchange = () => {
        const raw = faction.value;
        actions.onSetFaction(raw === 'random' ? 'random' : Number(raw));
      };
      panel.append(el('br'), el('label', { textContent: 'Faction: ' }), faction);
    }

    if (state.isHost) {
      const start = el('button', { textContent: 'Start game', disabled: !playerSlotsFull });
      start.onclick = () => {
        actions.onStart();
      };
      panel.append(el('hr'), start);
    } else {
      panel.append(el('hr'), el('p', { textContent: 'Waiting for host to start…' }));
    }

    if (state.error) panel.append(errorLine(state.error));
    root.append(panel);
  };

  return { root, render };
}
