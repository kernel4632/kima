/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {SliderElement} from './slider-element.js';

declare global {
  interface HTMLElementTagNameMap {
    /** A Material Design slider component. */
    'kima-slider-core': SliderElement;
  }
}

customElements.define('kima-slider-core', SliderElement);
