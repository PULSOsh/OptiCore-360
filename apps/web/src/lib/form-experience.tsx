'use client';

import { useEffect } from 'react';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function messageFor(field: Field): string {
  const validity = field.validity;
  if (validity.valueMissing) return 'Preencha este campo obrigatório.';
  if (validity.typeMismatch && field instanceof HTMLInputElement && field.type === 'email') return 'Informe um e-mail válido, como nome@empresa.com.';
  if (validity.tooShort && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return `Use pelo menos ${field.minLength} caracteres.`;
  if (validity.tooLong && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return `Use no máximo ${field.maxLength} caracteres.`;
  if (validity.rangeUnderflow && field instanceof HTMLInputElement) return `O valor mínimo é ${field.min}.`;
  if (validity.rangeOverflow && field instanceof HTMLInputElement) return `O valor máximo é ${field.max}.`;
  if (validity.stepMismatch) return 'Informe um valor compatível com o intervalo permitido.';
  if (validity.badInput) return 'Informe um valor numérico válido.';
  if (validity.patternMismatch) return field.title || 'Confira o formato informado.';
  return 'Confira este campo antes de continuar.';
}

function enhance(field: Field) {
  if (!field.name && field.id) field.name = field.id;
  if (field instanceof HTMLInputElement) {
    if (field.type === 'email') { field.inputMode = 'email'; field.maxLength ||= 254; }
    if (field.type === 'tel') { field.inputMode = 'tel'; field.maxLength ||= 20; }
    if (field.type === 'password') field.maxLength ||= 128;
    if (['text', 'search'].includes(field.type)) field.maxLength ||= 200;
    if (field.type === 'number' && !field.inputMode) field.inputMode = 'decimal';
    const key = `${field.id} ${field.name}`.toLowerCase();
    if (key.includes('email') && !field.autocomplete) field.autocomplete = 'email';
    if ((key.includes('phone') || key.includes('telefone')) && !field.autocomplete) field.autocomplete = 'tel';
    if (key.includes('name') && !field.autocomplete) field.autocomplete = 'name';
  } else if (field instanceof HTMLTextAreaElement) field.maxLength ||= 2000;
}

export function FormExperience() {
  useEffect(() => {
    const selector = 'input:not([type="hidden"]), select, textarea';
    const enhanceAll = (root: ParentNode) => root.querySelectorAll<Field>(selector).forEach(enhance);
    enhanceAll(document);

    const onInvalid = (event: Event) => {
      const field = event.target as Field;
      if (!field.matches(selector)) return;
      field.setCustomValidity('');
      if (!field.validity.valid) field.setCustomValidity(messageFor(field));
      field.setAttribute('aria-invalid', 'true');
      field.dataset.touched = 'true';
      field.form?.classList.add('form-was-validated');
    };
    const onInput = (event: Event) => {
      const field = event.target as Field;
      if (!field.matches(selector)) return;
      field.setCustomValidity('');
      if (field.validity.valid) field.removeAttribute('aria-invalid');
    };
    const onBlur = (event: Event) => {
      const field = event.target as Field;
      if (!field.matches(selector)) return;
      if (field instanceof HTMLInputElement && ['text', 'email', 'tel', 'search'].includes(field.type)) field.value = field.value.trim();
      field.dataset.touched = 'true';
    };
    const observer = new MutationObserver((entries) => entries.forEach((entry) => entry.addedNodes.forEach((node) => { if (node instanceof HTMLElement) { if (node.matches(selector)) enhance(node as Field); enhanceAll(node); } })));
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('invalid', onInvalid, true);
    document.addEventListener('input', onInput, true);
    document.addEventListener('blur', onBlur, true);
    return () => { observer.disconnect(); document.removeEventListener('invalid', onInvalid, true); document.removeEventListener('input', onInput, true); document.removeEventListener('blur', onBlur, true); };
  }, []);
  return null;
}
