/** AboutModal.ts - renders the About panel. Data comes from AboutService; App.ts handles all clicks. */
import type { Contributor, ContributorGroup } from '../services/AboutService.js';

export interface AboutModalState {
  groups: ContributorGroup[];
  canEdit: boolean;                                    // admin is logged in
  isEditing: boolean;                                  // edit mode is on
  editing: { group: number; person: number } | null;   // person currently being edited
  isAdding: boolean;                                   // "Add" form is open
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const emptyPerson: Contributor = { name: '', role: '', description: '' };

// Name / role / description inputs. `prefix` makes the ids unique (about-edit-name, about-add-name, ...).
function personFields(prefix: string, person: Contributor = emptyPerson): string {
  return `
    <label>Name <input id="${prefix}-name" value="${escapeHtml(person.name)}" required></label>
    <label>Role <input id="${prefix}-role" value="${escapeHtml(person.role)}" required></label>
    <label>Description <textarea id="${prefix}-description" rows="2">${escapeHtml(person.description)}</textarea></label>
  `;
}

function renderPerson(state: AboutModalState, person: Contributor, g: number, p: number): string {
  if (state.editing?.group === g && state.editing.person === p) {
    return `
      <li class="about-person about-person-form">
        ${personFields('about-edit', person)}
        <div class="about-edit-actions">
          <button id="btn-save-about-person">Save</button>
          <button id="btn-cancel-about-person">Cancel</button>
        </div>
      </li>`;
  }

  const deleteButton = person.permanent ? '' : `
    <button class="about-delete-person" data-group="${g}" data-person="${p}" aria-label="Delete ${escapeHtml(person.name)}">Delete</button>`;

  const actions = state.isEditing ? `
    <div class="about-edit-actions">
      <button class="about-edit-person" data-group="${g}" data-person="${p}" aria-label="Edit ${escapeHtml(person.name)}">Edit</button>
      ${deleteButton}
    </div>` : '';

  return `
    <li class="about-person">
      <div class="about-person-header">
        <span class="about-person-name">${escapeHtml(person.name)}</span>
        <span class="about-person-role">${escapeHtml(person.role)}</span>
      </div>
      <p>${escapeHtml(person.description)}</p>
      ${actions}
    </li>`;
}

// Add form: pick a category first; the fields unlock once one is chosen (see App.ts).
function renderAddForm(state: AboutModalState): string {
  if (!state.isAdding) return '';
  const options = state.groups
    .map((group, i) => `<option value="${i}">${escapeHtml(group.heading)}</option>`)
    .join('');
  return `
    <section class="about-add-form">
      <h3>Add a contributor</h3>
      <label>Category
        <select id="about-add-group">
          <option value="" selected disabled>Choose a category…</option>
          ${options}
        </select>
      </label>
      <fieldset id="about-add-fields" disabled>
        ${personFields('about-add')}
      </fieldset>
      <div class="about-edit-actions">
        <button id="btn-save-new-about-person" disabled>Add</button>
        <button id="btn-cancel-new-about-person">Cancel</button>
      </div>
    </section>`;
}

function renderToolbar(state: AboutModalState): string {
  if (state.isEditing) {
    return `
      <div class="about-toolbar">
        <button id="btn-add-about-person" ${state.isAdding ? 'disabled' : ''}>Add</button>
        <button id="btn-export-about">Export JSON</button>
        <button id="btn-reset-about">Reset to defaults</button>
        <button id="btn-done-about">Done editing</button>
      </div>`;
  }
  return state.canEdit ? `<div class="about-toolbar"><button id="btn-edit-about">Edit</button></div>` : '';
}

export function AboutModal(state: AboutModalState): string {
  const groupsHtml = state.groups.map((group, g) => `
    <section class="about-group">
      <h3>${escapeHtml(group.heading)}</h3>
      <ul class="about-list">
        ${group.people.map((person, p) => renderPerson(state, person, g, p)).join('')}
      </ul>
    </section>
  `).join('');

  return `
    <div class="modal-overlay" id="about-modal-overlay">
      <div class="modal-content about-modal" role="dialog" aria-modal="true" aria-labelledby="about-modal-title">
        <h2 id="about-modal-title">About Freeze Tag</h2>
        <p class="about-intro">Freeze Tag was built as a CSE 5911 Capstone project at The Ohio State University. These are the people who made it.</p>
        ${renderToolbar(state)}
        ${renderAddForm(state)}
        ${groupsHtml}
        <button id="btn-close-about">Close</button>
      </div>
    </div>
  `;
}
