export interface CalculatorField {
  key: string;
  symbol: string;
  labelVi: string;
  unit: string;
  placeholder: string;
  min?: number;
  allowZero?: boolean;
}

export interface CalculatorDefinition {
  id: string;
  formulaNameVi: string;
  latex: string;
  fields: CalculatorField[];
  solve: (inputs: Record<string, number | null>) => CalculatorResult;
}

export interface CalculatorResult {
  ok: boolean;
  errorVi?: string;
  targetSymbol?: string;
  targetLabelVi?: string;
  value?: number;
  unit?: string;
  formattedValue?: string;
  stepsVi?: string[];
  warningVi?: string;
}

function roundSig(val: number, decimals = 4): number {
  if (!Number.isFinite(val)) return val;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function countProvided(inputs: Record<string, number | null>, keys: string[]): string[] {
  return keys.filter((k) => inputs[k] !== null && inputs[k] !== undefined && Number.isFinite(inputs[k] as number));
}

export const FORMULA_CALCULATORS: Record<string, CalculatorDefinition> = {
  spring_period: {
    id: 'spring_period',
    formulaNameVi: 'Chu kỳ con lắc lò xo',
    latex: 'T = 2\\pi\\sqrt{\\frac{m}{k}}',
    fields: [
      { key: 'T', symbol: 'T', labelVi: 'Chu kỳ dao động', unit: 's', placeholder: 'Để trống để tính T' },
      { key: 'm', symbol: 'm', labelVi: 'Khối lượng vật', unit: 'kg', placeholder: 'VD: 0.2' },
      { key: 'k', symbol: 'k', labelVi: 'Độ cứng lò xo', unit: 'N/m', placeholder: 'VD: 20' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['T', 'm', 'k']);
      if (provided.length !== 2) {
        return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng đã biết và để trống 1 đại lượng cần tính.' };
      }
      const { T, m, k } = inputs;
      if (T === null || T === undefined) {
        if (m! <= 0 || k! <= 0) return { ok: false, errorVi: 'Khối lượng m và độ cứng k phải lớn hơn 0.' };
        const res = 2 * Math.PI * Math.sqrt(m! / k!);
        return {
          ok: true,
          targetSymbol: 'T',
          targetLabelVi: 'Chu kỳ dao động',
          value: roundSig(res),
          unit: 's',
          formattedValue: `${roundSig(res)} s`,
          stepsVi: [
            `Áp dụng công thức: T = 2π√(m / k)`,
            `Thay số (hệ SI): T = 2π × √(${m} / ${k}) = 2π × √(${roundSig(m! / k!, 6)})`,
            `Kết quả: T ≈ ${roundSig(res)} s (tần số f ≈ ${roundSig(1 / res)} Hz)`,
          ],
        };
      }
      if (m === null || m === undefined) {
        if (T! <= 0 || k! <= 0) return { ok: false, errorVi: 'Chu kỳ T và độ cứng k phải lớn hơn 0.' };
        const res = (k! * T! * T!) / (4 * Math.PI * Math.PI);
        return {
          ok: true,
          targetSymbol: 'm',
          targetLabelVi: 'Khối lượng vật',
          value: roundSig(res),
          unit: 'kg',
          formattedValue: `${roundSig(res)} kg`,
          stepsVi: [
            `Biến đổi công thức: m = k·T² / (4π²)`,
            `Thay số: m = (${k} × ${T}²) / (4π²)`,
            `Kết quả: m ≈ ${roundSig(res)} kg`,
          ],
        };
      }
      if (T! <= 0 || m! <= 0) return { ok: false, errorVi: 'Chu kỳ T và khối lượng m phải lớn hơn 0.' };
      const res = (4 * Math.PI * Math.PI * m!) / (T! * T!);
      return {
        ok: true,
        targetSymbol: 'k',
        targetLabelVi: 'Độ cứng lò xo',
        value: roundSig(res),
        unit: 'N/m',
        formattedValue: `${roundSig(res)} N/m`,
        stepsVi: [
          `Biến đổi công thức: k = 4π²·m / T²`,
          `Thay số: k = (4π² × ${m}) / ${T}²`,
          `Kết quả: k ≈ ${roundSig(res)} N/m`,
        ],
      };
    },
  },

  simple_pendulum_period: {
    id: 'simple_pendulum_period',
    formulaNameVi: 'Chu kỳ con lắc đơn',
    latex: 'T = 2\\pi\\sqrt{\\frac{l}{g}}',
    fields: [
      { key: 'T', symbol: 'T', labelVi: 'Chu kỳ dao động', unit: 's', placeholder: 'Để trống để tính T' },
      { key: 'l', symbol: 'l', labelVi: 'Chiều dài dây treo', unit: 'm', placeholder: 'VD: 1.0' },
      { key: 'g', symbol: 'g', labelVi: 'Gia tốc trọng trường', unit: 'm/s²', placeholder: 'VD: 9.8' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['T', 'l', 'g']);
      if (provided.length !== 2) {
        return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng đã biết và để trống 1 đại lượng cần tính.' };
      }
      const { T, l, g } = inputs;
      if (T === null || T === undefined) {
        if (l! <= 0 || g! <= 0) return { ok: false, errorVi: 'Chiều dài l và gia tốc trọng trường g phải lớn hơn 0.' };
        const res = 2 * Math.PI * Math.sqrt(l! / g!);
        return {
          ok: true,
          targetSymbol: 'T',
          targetLabelVi: 'Chu kỳ dao động',
          value: roundSig(res),
          unit: 's',
          formattedValue: `${roundSig(res)} s`,
          warningVi: 'Lưu ý: Công thức đúng gần đúng với điều kiện dao động nhỏ (α₀ ≤ 10°).',
          stepsVi: [
            `Áp dụng công thức con lắc đơn (góc lệch nhỏ): T = 2π√(l / g)`,
            `Thay số: T = 2π × √(${l} / ${g})`,
            `Kết quả: T ≈ ${roundSig(res)} s`,
          ],
        };
      }
      if (l === null || l === undefined) {
        if (T! <= 0 || g! <= 0) return { ok: false, errorVi: 'Chu kỳ T và gia tốc g phải lớn hơn 0.' };
        const res = (g! * T! * T!) / (4 * Math.PI * Math.PI);
        return {
          ok: true,
          targetSymbol: 'l',
          targetLabelVi: 'Chiều dài dây treo',
          value: roundSig(res),
          unit: 'm',
          formattedValue: `${roundSig(res)} m`,
          stepsVi: [
            `Biến đổi: l = g·T² / (4π²)`,
            `Thay số: l = (${g} × ${T}²) / (4π²)`,
            `Kết quả: l ≈ ${roundSig(res)} m`,
          ],
        };
      }
      if (T! <= 0 || l! <= 0) return { ok: false, errorVi: 'Chu kỳ T và chiều dài l phải lớn hơn 0.' };
      const res = (4 * Math.PI * Math.PI * l!) / (T! * T!);
      return {
        ok: true,
        targetSymbol: 'g',
        targetLabelVi: 'Gia tốc trọng trường',
        value: roundSig(res),
        unit: 'm/s²',
        formattedValue: `${roundSig(res)} m/s²`,
        stepsVi: [
          `Biến đổi: g = 4π²·l / T²`,
          `Thay số: g = (4π² × ${l}) / ${T}²`,
          `Kết quả: g ≈ ${roundSig(res)} m/s²`,
        ],
      };
    },
  },

  newton_second: {
    id: 'newton_second',
    formulaNameVi: 'Định luật II Newton',
    latex: 'F = m \\cdot a',
    fields: [
      { key: 'F', symbol: 'F', labelVi: 'Hợp lực tác dụng', unit: 'N', placeholder: 'VD: 10' },
      { key: 'm', symbol: 'm', labelVi: 'Khối lượng vật', unit: 'kg', placeholder: 'VD: 2' },
      { key: 'a', symbol: 'a', labelVi: 'Gia tốc', unit: 'm/s²', placeholder: 'Để trống để tính a' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['F', 'm', 'a']);
      if (provided.length !== 2) {
        return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng đã biết.' };
      }
      const { F, m, a } = inputs;
      if (F === null || F === undefined) {
        if (m! <= 0) return { ok: false, errorVi: 'Khối lượng m phải lớn hơn 0.' };
        const res = m! * a!;
        return {
          ok: true,
          targetSymbol: 'F',
          targetLabelVi: 'Hợp lực tác dụng',
          value: roundSig(res),
          unit: 'N',
          formattedValue: `${roundSig(res)} N`,
          stepsVi: [`Áp dụng F = m·a`, `Thay số: F = ${m} × ${a} = ${roundSig(res)} N`],
        };
      }
      if (m === null || m === undefined) {
        if (a! === 0) return { ok: false, errorVi: 'Gia tốc a phải khác 0 để tính khối lượng m.' };
        const res = F! / a!;
        if (res <= 0) return { ok: false, errorVi: 'Tỉ số F/a không hợp lý vì khối lượng phải dương (F và a phải cùng dấu).' };
        return {
          ok: true,
          targetSymbol: 'm',
          targetLabelVi: 'Khối lượng vật',
          value: roundSig(res),
          unit: 'kg',
          formattedValue: `${roundSig(res)} kg`,
          stepsVi: [`Biến đổi m = F / a`, `Thay số: m = ${F} / ${a} = ${roundSig(res)} kg`],
        };
      }
      if (m! <= 0) return { ok: false, errorVi: 'Khối lượng m phải lớn hơn 0.' };
      const res = F! / m!;
      return {
        ok: true,
        targetSymbol: 'a',
        targetLabelVi: 'Gia tốc',
        value: roundSig(res),
        unit: 'm/s²',
        formattedValue: `${roundSig(res)} m/s²`,
        stepsVi: [`Biến đổi a = F / m`, `Thay số: a = ${F} / ${m} = ${roundSig(res)} m/s²`],
      };
    },
  },

  kinetic_energy: {
    id: 'kinetic_energy',
    formulaNameVi: 'Động năng',
    latex: 'W_d = \\frac{1}{2}mv^2',
    fields: [
      { key: 'Wd', symbol: 'W_đ', labelVi: 'Động năng', unit: 'J', placeholder: 'Để trống để tính W_đ' },
      { key: 'm', symbol: 'm', labelVi: 'Khối lượng', unit: 'kg', placeholder: 'VD: 1.5' },
      { key: 'v', symbol: 'v', labelVi: 'Tốc độ', unit: 'm/s', placeholder: 'VD: 4' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['Wd', 'm', 'v']);
      if (provided.length !== 2) return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng.' };
      const { Wd, m, v } = inputs;
      if (Wd === null || Wd === undefined) {
        if (m! <= 0) return { ok: false, errorVi: 'Khối lượng m phải lớn hơn 0.' };
        const res = 0.5 * m! * v! * v!;
        return {
          ok: true,
          targetSymbol: 'W_đ',
          targetLabelVi: 'Động năng',
          value: roundSig(res),
          unit: 'J',
          formattedValue: `${roundSig(res)} J`,
          stepsVi: [`Áp dụng W_đ = ½·m·v²`, `Thay số: W_đ = 0.5 × ${m} × ${v}² = ${roundSig(res)} J`],
        };
      }
      if (m === null || m === undefined) {
        if (Wd! < 0 || v! === 0) return { ok: false, errorVi: 'Động năng phải ≥ 0 và tốc độ v phải khác 0.' };
        const res = (2 * Wd!) / (v! * v!);
        return {
          ok: true,
          targetSymbol: 'm',
          targetLabelVi: 'Khối lượng',
          value: roundSig(res),
          unit: 'kg',
          formattedValue: `${roundSig(res)} kg`,
          stepsVi: [`Biến đổi m = 2W_đ / v²`, `Thay số: m = 2 × ${Wd} / ${v}² = ${roundSig(res)} kg`],
        };
      }
      if (Wd! < 0 || m! <= 0) return { ok: false, errorVi: 'W_đ phải ≥ 0 và m phải > 0.' };
      const res = Math.sqrt((2 * Wd!) / m!);
      return {
        ok: true,
        targetSymbol: 'v',
        targetLabelVi: 'Tốc độ',
        value: roundSig(res),
        unit: 'm/s',
        formattedValue: `${roundSig(res)} m/s`,
        stepsVi: [`Biến đổi v = √(2W_đ / m)`, `Thay số: v = √(2 × ${Wd} / ${m}) = ${roundSig(res)} m/s`],
      };
    },
  },

  wave_speed: {
    id: 'wave_speed',
    formulaNameVi: 'Bước sóng và tốc độ truyền sóng',
    latex: '\\lambda = v \\cdot T = \\frac{v}{f}',
    fields: [
      { key: 'lambda', symbol: 'λ', labelVi: 'Bước sóng', unit: 'm', placeholder: 'Để trống để tính λ' },
      { key: 'v', symbol: 'v', labelVi: 'Tốc độ truyền sóng', unit: 'm/s', placeholder: 'VD: 340' },
      { key: 'f', symbol: 'f', labelVi: 'Tần số sóng', unit: 'Hz', placeholder: 'VD: 100' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['lambda', 'v', 'f']);
      if (provided.length !== 2) return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng.' };
      const { lambda, v, f } = inputs;
      if (lambda === null || lambda === undefined) {
        if (v! <= 0 || f! <= 0) return { ok: false, errorVi: 'Tốc độ v và tần số f phải dương.' };
        const res = v! / f!;
        return {
          ok: true,
          targetSymbol: 'λ',
          targetLabelVi: 'Bước sóng',
          value: roundSig(res),
          unit: 'm',
          formattedValue: `${roundSig(res)} m`,
          stepsVi: [`Áp dụng λ = v / f`, `Thay số: λ = ${v} / ${f} = ${roundSig(res)} m`],
        };
      }
      if (v === null || v === undefined) {
        if (lambda! <= 0 || f! <= 0) return { ok: false, errorVi: 'Bước sóng λ và tần số f phải dương.' };
        const res = lambda! * f!;
        return {
          ok: true,
          targetSymbol: 'v',
          targetLabelVi: 'Tốc độ truyền sóng',
          value: roundSig(res),
          unit: 'm/s',
          formattedValue: `${roundSig(res)} m/s`,
          stepsVi: [`Biến đổi v = λ·f`, `Thay số: v = ${lambda} × ${f} = ${roundSig(res)} m/s`],
        };
      }
      if (lambda! <= 0 || v! <= 0) return { ok: false, errorVi: 'Bước sóng λ và tốc độ v phải dương.' };
      const res = v! / lambda!;
      return {
        ok: true,
        targetSymbol: 'f',
        targetLabelVi: 'Tần số sóng',
        value: roundSig(res),
        unit: 'Hz',
        formattedValue: `${roundSig(res)} Hz`,
        stepsVi: [`Biến đổi f = v / λ`, `Thay số: f = ${v} / ${lambda} = ${roundSig(res)} Hz`],
      };
    },
  },

  ohm_law: {
    id: 'ohm_law',
    formulaNameVi: 'Định luật Ohm cho đoạn mạch',
    latex: 'I = \\frac{U}{R}',
    fields: [
      { key: 'I', symbol: 'I', labelVi: 'Cường độ dòng điện', unit: 'A', placeholder: 'Để trống để tính I' },
      { key: 'U', symbol: 'U', labelVi: 'Hiệu điện thế', unit: 'V', placeholder: 'VD: 12' },
      { key: 'R', symbol: 'R', labelVi: 'Điện trở', unit: 'Ω', placeholder: 'VD: 6' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['I', 'U', 'R']);
      if (provided.length !== 2) return { ok: false, errorVi: 'Vui lòng nhập đúng 2 đại lượng.' };
      const { I, U, R } = inputs;
      if (I === null || I === undefined) {
        if (R! <= 0) return { ok: false, errorVi: 'Điện trở R phải lớn hơn 0.' };
        const res = U! / R!;
        return {
          ok: true,
          targetSymbol: 'I',
          targetLabelVi: 'Cường độ dòng điện',
          value: roundSig(res),
          unit: 'A',
          formattedValue: `${roundSig(res)} A`,
          stepsVi: [`Áp dụng I = U / R`, `Thay số: I = ${U} / ${R} = ${roundSig(res)} A`],
        };
      }
      if (U === null || U === undefined) {
        if (R! <= 0) return { ok: false, errorVi: 'Điện trở R phải lớn hơn 0.' };
        const res = I! * R!;
        return {
          ok: true,
          targetSymbol: 'U',
          targetLabelVi: 'Hiệu điện thế',
          value: roundSig(res),
          unit: 'V',
          formattedValue: `${roundSig(res)} V`,
          stepsVi: [`Biến đổi U = I·R`, `Thay số: U = ${I} × ${R} = ${roundSig(res)} V`],
        };
      }
      if (I! === 0) return { ok: false, errorVi: 'Cường độ dòng điện I phải khác 0 để xác định điện trở R.' };
      const res = U! / I!;
      if (res <= 0) return { ok: false, errorVi: 'Điện trở R phải dương (U và I phải cùng dấu).' };
      return {
        ok: true,
        targetSymbol: 'R',
        targetLabelVi: 'Điện trở',
        value: roundSig(res),
        unit: 'Ω',
        formattedValue: `${roundSig(res)} Ω`,
        stepsVi: [`Biến đổi R = U / I`, `Thay số: R = ${U} / ${I} = ${roundSig(res)} Ω`],
      };
    },
  },

  coulomb_law: {
    id: 'coulomb_law',
    formulaNameVi: 'Định luật Coulomb',
    latex: 'F = k\\frac{|q_1 q_2|}{\\varepsilon r^2}',
    fields: [
      { key: 'q1', symbol: 'q₁', labelVi: 'Điện tích q₁', unit: 'C', placeholder: 'VD: 2e-6' },
      { key: 'q2', symbol: 'q₂', labelVi: 'Điện tích q₂', unit: 'C', placeholder: 'VD: -3e-6' },
      { key: 'r', symbol: 'r', labelVi: 'Khoảng cách r', unit: 'm', placeholder: 'VD: 0.1' },
      { key: 'eps', symbol: 'ε', labelVi: 'Hằng số điện môi', unit: 'không đơn vị', placeholder: 'VD: 1 (chân không)' },
    ],
    solve: (inputs) => {
      const { q1, q2, r, eps } = inputs;
      if (q1 == null || q2 == null || r == null || eps == null) {
        return { ok: false, errorVi: 'Vui lòng nhập đầy đủ q₁, q₂, r và hằng số điện môi ε.' };
      }
      if (r <= 0 || eps < 1) {
        return { ok: false, errorVi: 'Khoảng cách r phải > 0 và hằng số điện môi ε ≥ 1.' };
      }
      const k = 9e9;
      const res = (k * Math.abs(q1 * q2)) / (eps * r * r);
      const interaction = q1 * q2 < 0 ? 'hút nhau' : q1 * q2 > 0 ? 'đẩy nhau' : 'không tương tác';
      return {
        ok: true,
        targetSymbol: 'F',
        targetLabelVi: 'Lực tương tác tĩnh điện',
        value: roundSig(res, 6),
        unit: 'N',
        formattedValue: `${roundSig(res, 6)} N`,
        stepsVi: [
          `Với k = 9×10⁹ N·m²/C², áp dụng F = k·|q₁q₂| / (ε·r²)`,
          `Thay số: F = 9×10⁹ × |${q1} × ${q2}| / (${eps} × ${r}²)`,
          `Kết quả: F ≈ ${roundSig(res, 6)} N (hai điện tích ${interaction})`,
        ],
      };
    },
  },

  specific_heat: {
    id: 'specific_heat',
    formulaNameVi: 'Nhiệt lượng thu vào / tỏa ra',
    latex: 'Q = m \\cdot c \\cdot \\Delta T',
    fields: [
      { key: 'Q', symbol: 'Q', labelVi: 'Nhiệt lượng', unit: 'J', placeholder: 'Để trống để tính Q' },
      { key: 'm', symbol: 'm', labelVi: 'Khối lượng', unit: 'kg', placeholder: 'VD: 2' },
      { key: 'c', symbol: 'c', labelVi: 'Nhiệt dung riêng', unit: 'J/(kg·K)', placeholder: 'VD: 4200 (nước)' },
      { key: 'dT', symbol: 'ΔT', labelVi: 'Độ biến thiên nhiệt độ', unit: 'K hoặc °C', placeholder: 'VD: 50' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['Q', 'm', 'c', 'dT']);
      if (provided.length !== 3) return { ok: false, errorVi: 'Vui lòng nhập 3 trong 4 đại lượng để tính đại lượng còn lại.' };
      const { Q, m, c, dT } = inputs;
      if (Q == null) {
        if (m! <= 0 || c! <= 0) return { ok: false, errorVi: 'm và c phải lớn hơn 0.' };
        const res = m! * c! * dT!;
        return {
          ok: true,
          targetSymbol: 'Q',
          targetLabelVi: 'Nhiệt lượng',
          value: roundSig(res),
          unit: 'J',
          formattedValue: `${roundSig(res)} J`,
          stepsVi: [`Áp dụng Q = m·c·ΔT`, `Q = ${m} × ${c} × ${dT} = ${roundSig(res)} J`],
        };
      }
      if (m == null) {
        if (c! <= 0 || dT! === 0) return { ok: false, errorVi: 'c > 0 và ΔT ≠ 0.' };
        const res = Q! / (c! * dT!);
        if (res <= 0) return { ok: false, errorVi: 'Khối lượng tính được không dương, hãy kiểm tra dấu Q và ΔT.' };
        return {
          ok: true,
          targetSymbol: 'm',
          targetLabelVi: 'Khối lượng',
          value: roundSig(res),
          unit: 'kg',
          formattedValue: `${roundSig(res)} kg`,
          stepsVi: [`m = Q / (c·ΔT) = ${roundSig(res)} kg`],
        };
      }
      if (c == null) {
        if (m! <= 0 || dT! === 0) return { ok: false, errorVi: 'm > 0 và ΔT ≠ 0.' };
        const res = Q! / (m! * dT!);
        if (res <= 0) return { ok: false, errorVi: 'Nhiệt dung riêng phải dương.' };
        return {
          ok: true,
          targetSymbol: 'c',
          targetLabelVi: 'Nhiệt dung riêng',
          value: roundSig(res),
          unit: 'J/(kg·K)',
          formattedValue: `${roundSig(res)} J/(kg·K)`,
          stepsVi: [`c = Q / (m·ΔT) = ${roundSig(res)} J/(kg·K)`],
        };
      }
      if (m! <= 0 || c! <= 0) return { ok: false, errorVi: 'm và c phải lớn hơn 0.' };
      const res = Q! / (m! * c!);
      return {
        ok: true,
        targetSymbol: 'ΔT',
        targetLabelVi: 'Độ biến thiên nhiệt độ',
        value: roundSig(res),
        unit: 'K',
        formattedValue: `${roundSig(res)} K`,
        stepsVi: [`ΔT = Q / (m·c) = ${roundSig(res)} K`],
      };
    },
  },

  ideal_gas_clapeyron: {
    id: 'ideal_gas_clapeyron',
    formulaNameVi: 'Phương trình Clapeyron – Khí lý tưởng',
    latex: 'pV = nRT',
    fields: [
      { key: 'p', symbol: 'p', labelVi: 'Áp suất', unit: 'Pa', placeholder: 'VD: 101325' },
      { key: 'V', symbol: 'V', labelVi: 'Thể tích', unit: 'm³', placeholder: 'VD: 0.0224' },
      { key: 'n', symbol: 'n', labelVi: 'Số mol khí', unit: 'mol', placeholder: 'VD: 1' },
      { key: 'T', symbol: 'T', labelVi: 'Nhiệt độ tuyệt đối', unit: 'K', placeholder: 'Để trống để tính T' },
    ],
    solve: (inputs) => {
      const provided = countProvided(inputs, ['p', 'V', 'n', 'T']);
      if (provided.length !== 3) return { ok: false, errorVi: 'Vui lòng nhập 3 trong 4 đại lượng (R = 8.31 J/(mol·K)).' };
      const R = 8.31;
      const { p, V, n, T } = inputs;
      if (T == null) {
        if (p! <= 0 || V! <= 0 || n! <= 0) return { ok: false, errorVi: 'p, V, n phải dương.' };
        const res = (p! * V!) / (n! * R);
        return {
          ok: true,
          targetSymbol: 'T',
          targetLabelVi: 'Nhiệt độ tuyệt đối',
          value: roundSig(res),
          unit: 'K',
          formattedValue: `${roundSig(res)} K (${roundSig(res - 273.15)} °C)`,
          stepsVi: [`Biến đổi T = pV / (nR)`, `T = (${p} × ${V}) / (${n} × 8.31) ≈ ${roundSig(res)} K`],
        };
      }
      if (p == null) {
        if (V! <= 0 || n! <= 0 || T! <= 0) return { ok: false, errorVi: 'V, n, T (Kelvin) phải dương.' };
        const res = (n! * R * T!) / V!;
        return {
          ok: true,
          targetSymbol: 'p',
          targetLabelVi: 'Áp suất',
          value: roundSig(res),
          unit: 'Pa',
          formattedValue: `${roundSig(res)} Pa`,
          stepsVi: [`p = nRT / V = ${roundSig(res)} Pa`],
        };
      }
      if (V == null) {
        if (p! <= 0 || n! <= 0 || T! <= 0) return { ok: false, errorVi: 'p, n, T (Kelvin) phải dương.' };
        const res = (n! * R * T!) / p!;
        return {
          ok: true,
          targetSymbol: 'V',
          targetLabelVi: 'Thể tích',
          value: roundSig(res, 6),
          unit: 'm³',
          formattedValue: `${roundSig(res, 6)} m³`,
          stepsVi: [`V = nRT / p = ${roundSig(res, 6)} m³`],
        };
      }
      if (p! <= 0 || V! <= 0 || T! <= 0) return { ok: false, errorVi: 'p, V, T (Kelvin) phải dương.' };
      const res = (p! * V!) / (R * T!);
      return {
        ok: true,
        targetSymbol: 'n',
        targetLabelVi: 'Số mol khí',
        value: roundSig(res),
        unit: 'mol',
        formattedValue: `${roundSig(res)} mol`,
        stepsVi: [`n = pV / (RT) = ${roundSig(res)} mol`],
      };
    },
  },

  radioactive_decay: {
    id: 'radioactive_decay',
    formulaNameVi: 'Định luật phóng xạ',
    latex: 'N = N_0 \\cdot 2^{-\\frac{t}{T}}',
    fields: [
      { key: 'N0', symbol: 'N₀', labelVi: 'Số hạt nhân ban đầu', unit: 'hạt', placeholder: 'VD: 1000' },
      { key: 't', symbol: 't', labelVi: 'Thời gian phân rã', unit: 'cùng đơn vị T', placeholder: 'VD: 10' },
      { key: 'T', symbol: 'T', labelVi: 'Chu kỳ bán rã', unit: 'cùng đơn vị t', placeholder: 'VD: 5' },
    ],
    solve: (inputs) => {
      const { N0, t, T } = inputs;
      if (N0 == null || t == null || T == null) {
        return { ok: false, errorVi: 'Vui lòng nhập đầy đủ N₀, thời gian t và chu kỳ bán rã T.' };
      }
      if (N0 <= 0 || t < 0 || T <= 0) {
        return { ok: false, errorVi: 'N₀ > 0, T > 0 và t ≥ 0.' };
      }
      const remaining = N0 * Math.pow(2, -t / T);
      const decayed = N0 - remaining;
      return {
        ok: true,
        targetSymbol: 'N',
        targetLabelVi: 'Số hạt nhân còn lại',
        value: roundSig(remaining),
        unit: 'hạt',
        formattedValue: `${roundSig(remaining)} hạt (đã phân rã: ${roundSig(decayed)})`,
        stepsVi: [
          `Áp dụng N(t) = N₀ · 2^(-t/T)`,
          `Thay số: N = ${N0} × 2^(-${t}/${T}) = ${roundSig(remaining)} hạt`,
          `Số hạt đã phân rã: ΔN = N₀ - N = ${roundSig(decayed)} hạt`,
        ],
      };
    },
  },
};
