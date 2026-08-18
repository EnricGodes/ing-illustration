import type { AccessorySlot } from '../config/assetManifest';
import type { ColourRole } from '../config/colourRoles';

export type Confidence = 'High' | 'Medium' | 'Low';

/** The complete, exportable description of a character. */
export interface CharacterState {
  hairStyleId: string;
  eyebrowsId: string;
  eyesId: string;
  noseId: string;
  mouthId: string;
  /** null means the explicit "None" option. */
  expressionId: string | null;
  showEars: boolean;

  /**
   * One accessory per slot, or null for none. Kept as separate fields rather
   * than a map so the shallow per-key comparisons elsewhere keep working.
   */
  eyewearId: string | null;
  earringsId: string | null;
  foreheadId: string | null;
  hatId: string | null;

  /**
   * Active preset from the Facial expression tab, or null when the user has
   * composed the face by hand. Drives the per-feature transforms.
   */
  facialExpressionId: string | null;

  skinTone: string;
  /** Derived from skinTone via SKIN_TO_NECK, but overridable. */
  neckTone: string;
  hairColour: string;
  headwearColour: string;
  /** Shared by every accessory, so a worn set reads as one. */
  accessoryColour: string;
  /** null keeps each mouth asset's own approved lip colour. Teeth stay white. */
  lipColour: string | null;
  backgroundColour: string;
  /** Export the background as a rectangle, or leave it transparent. */
  transparentBackground: boolean;
}

/**
 * Concrete value per role. `null` means "leave the artwork's own colour alone":
 * the CSS variable is then not emitted at all, so each shape falls back to the
 * literal source colour baked into the normalised markup. Setting an empty
 * string instead would NOT trigger the var() fallback.
 */
export type ColourRoleValues = Record<ColourRole, string | null>;

export type CharacterAction =
  | { type: 'setHairStyle'; id: string }
  | { type: 'setEyebrows'; id: string }
  | { type: 'setEyes'; id: string }
  | { type: 'setNose'; id: string }
  | { type: 'setMouth'; id: string }
  | { type: 'setExpression'; id: string | null }
  | { type: 'toggleEars'; value: boolean }
  | { type: 'setSkinTone'; hex: string }
  | { type: 'setNeckTone'; hex: string }
  | { type: 'setHairColour'; hex: string }
  | { type: 'setHeadwearColour'; hex: string }
  | { type: 'setAccessory'; slot: AccessorySlot; id: string | null }
  | { type: 'setAccessoryColour'; hex: string }
  | { type: 'setLipColour'; hex: string | null }
  | { type: 'setFacialExpression'; id: string }
  | { type: 'setBackgroundColour'; hex: string }
  | { type: 'setTransparentBackground'; value: boolean }
  | { type: 'applyProposal'; patch: Partial<CharacterState> }
  | { type: 'randomise'; character: CharacterState }
  | { type: 'reset' };
