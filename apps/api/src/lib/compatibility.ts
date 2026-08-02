interface PrescriptionInput {
  odSpherical: number | null;
  odCylinder: number | null;
  oeSpherical: number | null;
  oeCylinder: number | null;
}

interface LensInput {
  rangeSphericalMin: number | null;
  rangeSphericalMax: number | null;
  rangeCylinderMin: number | null;
  rangeCylinderMax: number | null;
}

interface FrameInput {
  aro: number | null;
  ponte: number | null;
  diagonalMaior: number | null;
}

interface MeasurementInput {
  aro: number | null;
  ponte: number | null;
  diagonalMaior: number | null;
}

export interface CompatibilityResult {
  score: number;
  notes: string[];
  warnings: string[];
}

function outOfRange(value: number | null, min: number | null, max: number | null): boolean {
  if (value === null || min === null || max === null) return false;
  return value < min || value > max;
}

export function checkCompatibility(
  prescription: PrescriptionInput,
  lens: LensInput | null,
  frame: FrameInput | null,
  measurement: MeasurementInput | null,
): CompatibilityResult {
  let score = 100;
  const notes: string[] = [];
  const warnings: string[] = [];

  if (lens) {
    const sphOut =
      outOfRange(prescription.odSpherical, lens.rangeSphericalMin, lens.rangeSphericalMax) ||
      outOfRange(prescription.oeSpherical, lens.rangeSphericalMin, lens.rangeSphericalMax);
    const cylOut =
      outOfRange(prescription.odCylinder, lens.rangeCylinderMin, lens.rangeCylinderMax) ||
      outOfRange(prescription.oeCylinder, lens.rangeCylinderMin, lens.rangeCylinderMax);

    if (sphOut) {
      score -= 35;
      warnings.push('O grau esférico da receita está fora da faixa de fabricação desta lente.');
    }
    if (cylOut) {
      score -= 25;
      warnings.push('O grau cilíndrico da receita está fora da faixa de fabricação desta lente.');
    }
    if (!sphOut && !cylOut && (lens.rangeSphericalMin !== null || lens.rangeCylinderMin !== null)) {
      notes.push('Receita compatível com a faixa de fabricação da lente selecionada.');
    }
  } else {
    notes.push('Selecione uma lente para validar a faixa de fabricação.');
  }

  if (frame && measurement) {
    if (frame.aro !== null && measurement.aro !== null) {
      const diff = Math.abs(frame.aro - measurement.aro);
      if (diff > 3) {
        score -= 15;
        warnings.push(`Diferença de ${diff.toFixed(1)}mm entre o aro da armação e a medida registrada.`);
      }
    }
    if (frame.ponte !== null && measurement.ponte !== null) {
      const diff = Math.abs(frame.ponte - measurement.ponte);
      if (diff > 2) {
        score -= 10;
        warnings.push(`Diferença de ${diff.toFixed(1)}mm entre a ponte da armação e a medida registrada.`);
      }
    }
    if (warnings.length === 0) {
      notes.push('Medidas consistentes com a armação selecionada.');
    }
  } else if (frame && !measurement) {
    notes.push('Registre as medidas de centragem para validar o ajuste com esta armação.');
  }

  score = Math.max(0, Math.min(100, score));

  return { score, notes, warnings };
}
