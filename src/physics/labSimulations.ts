import { GradeLevel } from '../types';

export type LabGroup =
  | 'mechanics'
  | 'oscillations_waves'
  | 'electricity'
  | 'thermodynamics'
  | 'magnetism'
  | 'optics_nuclear';

export interface LabParameter {
  key: string;
  labelVi: string;
  labelEn: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface LabMetric {
  labelVi: string;
  symbol: string;
  value: string;
  unit: string;
}

export interface LabDefinition {
  id: string;
  number: number;
  group: LabGroup;
  grade: GradeLevel;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  formulaLatex: string;
  formulaId: string;
  guideVi: string[];
  params: LabParameter[];
  quizQuestion: {
    questionVi: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  };
  computeMetrics: (params: Record<string, number>, t: number) => LabMetric[];
  getObservationVi: (params: Record<string, number>, t: number) => string;
}

export const LAB_GROUPS: { id: LabGroup; titleVi: string; titleEn: string }[] = [
  { id: 'mechanics', titleVi: 'Nhóm 1: Cơ học', titleEn: 'Group 1: Mechanics' },
  { id: 'oscillations_waves', titleVi: 'Nhóm 2: Dao động & Sóng', titleEn: 'Group 2: Oscillations & Waves' },
  { id: 'electricity', titleVi: 'Nhóm 3: Điện học', titleEn: 'Group 3: Electricity' },
  { id: 'thermodynamics', titleVi: 'Nhóm 4: Nhiệt học', titleEn: 'Group 4: Thermodynamics' },
  { id: 'magnetism', titleVi: 'Nhóm 5: Từ trường', titleEn: 'Group 5: Magnetism' },
  { id: 'optics_nuclear', titleVi: 'Nhóm 6: Quang học & Hạt nhân', titleEn: 'Group 6: Optics & Nuclear' },
];

export const LAB_EXPERIMENTS: LabDefinition[] = [
  // GROUP 1: MECHANICS (1 - 6)
  {
    id: 'lab_newton_2',
    number: 1,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Định luật II Newton',
    titleEn: "Newton's Second Law",
    summaryVi: 'Khảo sát mối liên hệ giữa gia tốc, hợp lực tác dụng và khối lượng của vật chuyển động trên mặt phẳng ngang.',
    formulaLatex: '\\vec{a} = \\frac{\\vec{F}_{hl}}{m} \\Rightarrow a = \\frac{F - \\mu m g}{m}',
    formulaId: 'f_newton_2',
    guideVi: [
      'Điều chỉnh lực kéo F, khối lượng m và hệ số ma sát trượt μ.',
      'Nhấn START để quan sát xe trượt tăng tốc hoặc đứng yên nếu lực kéo chưa thắng lực ma sát nghỉ cực đại.',
      'Theo dõi đồ thị vận tốc v(t) để kiểm nghiệm a = Δv/Δt.',
    ],
    params: [
      { key: 'F', labelVi: 'Lực kéo F', labelEn: 'Pulling Force F', unit: 'N', min: 0, max: 50, step: 1, defaultValue: 20 },
      { key: 'm', labelVi: 'Khối lượng m', labelEn: 'Mass m', unit: 'kg', min: 1, max: 15, step: 0.5, defaultValue: 4 },
      { key: 'mu', labelVi: 'Hệ số ma sát μ', labelEn: 'Friction μ', unit: '', min: 0, max: 0.6, step: 0.05, defaultValue: 0.1 },
    ],
    quizQuestion: {
      questionVi: 'Nếu giữ nguyên hợp lực tác dụng nhưng tăng khối lượng vật lên 2 lần thì gia tốc của vật sẽ:',
      options: ['Tăng 2 lần', 'Giảm 2 lần', 'Không đổi', 'Giảm 4 lần'],
      correctIndex: 1,
      explanationVi: 'Theo định luật II Newton a = F/m, gia tốc tỉ lệ nghịch với khối lượng khi hợp lực không đổi.',
    },
    computeMetrics: (p, t) => {
      const g = 9.8;
      const fms = p.mu * p.m * g;
      const netF = Math.max(0, p.F - fms);
      const a = netF / p.m;
      const v = a * t;
      const s = 0.5 * a * t * t;
      return [
        { labelVi: 'Lực ma sát', symbol: 'F_ms', value: fms.toFixed(2), unit: 'N' },
        { labelVi: 'Hợp lực', symbol: 'F_hl', value: netF.toFixed(2), unit: 'N' },
        { labelVi: 'Gia tốc', symbol: 'a', value: a.toFixed(2), unit: 'm/s²' },
        { labelVi: 'Vận tốc tức thời', symbol: 'v', value: v.toFixed(2), unit: 'm/s' },
        { labelVi: 'Quãng đường', symbol: 's', value: s.toFixed(2), unit: 'm' },
      ];
    },
    getObservationVi: (p) => {
      const fms = p.mu * p.m * 9.8;
      if (p.F <= fms) {
        return `Lực kéo F = ${p.F} N ≤ lực ma sát ${fms.toFixed(2)} N nên vật vẫn đứng yên (a = 0).`;
      }
      const a = (p.F - fms) / p.m;
      return `Hợp lực ${(p.F - fms).toFixed(2)} N làm vật có khối lượng ${p.m} kg chuyển động nhanh dần đều với gia tốc a = ${a.toFixed(2)} m/s².`;
    },
  },
  {
    id: 'lab_friction',
    number: 2,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Lực ma sát trên mặt phẳng nghiêng',
    titleEn: 'Friction on Inclined Plane',
    summaryVi: 'Phân tích trọng lực thành hai thành phần, khảo sát điều kiện trượt và lực ma sát trượt trên dốc nghiêng góc α.',
    formulaLatex: 'F_{ms} = \\mu N = \\mu m g \\cos\\alpha',
    formulaId: 'f_friction',
    guideVi: [
      'Thay đổi góc nghiêng α và hệ số ma sát μ.',
      'So sánh thành phần tiếp tuyến Px = mg·sinα với lực ma sát cực đại μmg·cosα.',
    ],
    params: [
      { key: 'alpha', labelVi: 'Góc nghiêng α', labelEn: 'Slope Angle α', unit: '°', min: 5, max: 60, step: 1, defaultValue: 30 },
      { key: 'm', labelVi: 'Khối lượng m', labelEn: 'Mass m', unit: 'kg', min: 1, max: 10, step: 0.5, defaultValue: 2 },
      { key: 'mu', labelVi: 'Hệ số ma sát μ', labelEn: 'Friction μ', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.25 },
    ],
    quizQuestion: {
      questionVi: 'Trên mặt phẳng nghiêng góc α, áp lực N của vật khối lượng m lên mặt nghiêng có độ lớn là:',
      options: ['mg·sinα', 'mg·cosα', 'mg·tanα', 'mg'],
      correctIndex: 1,
      explanationVi: 'Chiếu lên phương vuông góc mặt phẳng nghiêng: N = Py = mg·cosα.',
    },
    computeMetrics: (p, t) => {
      const g = 9.8;
      const rad = (p.alpha * Math.PI) / 180;
      const px = p.m * g * Math.sin(rad);
      const n = p.m * g * Math.cos(rad);
      const fms = p.mu * n;
      const net = Math.max(0, px - fms);
      const a = net / p.m;
      return [
        { labelVi: 'Thành phần Px', symbol: 'Px', value: px.toFixed(2), unit: 'N' },
        { labelVi: 'Phản lực N', symbol: 'N', value: n.toFixed(2), unit: 'N' },
        { labelVi: 'Lực ma sát', symbol: 'F_ms', value: fms.toFixed(2), unit: 'N' },
        { labelVi: 'Gia tốc trượt', symbol: 'a', value: a.toFixed(2), unit: 'm/s²' },
        { labelVi: 'Vận tốc', symbol: 'v', value: (a * t).toFixed(2), unit: 'm/s' },
      ];
    },
    getObservationVi: (p) => {
      const rad = (p.alpha * Math.PI) / 180;
      return Math.tan(rad) > p.mu
        ? `Vì tan(${p.alpha}°) = ${Math.tan(rad).toFixed(2)} > μ = ${p.mu}, vật trượt xuống dốc.`
        : `Vì tan(${p.alpha}°) ≤ μ = ${p.mu}, ma sát giữ vật cân bằng trên dốc.`;
    },
  },
  {
    id: 'lab_energy_conservation',
    number: 3,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Định luật bảo toàn cơ năng',
    titleEn: 'Conservation of Mechanical Energy',
    summaryVi: 'Quan sát sự chuyển hóa qua lại giữa động năng và thế năng khi vật trượt trên máng cong không ma sát.',
    formulaLatex: 'W = W_d + W_t = \\frac{1}{2}mv^2 + mgh = \\text{const}',
    formulaId: 'f_mech_energy',
    guideVi: [
      'Chọn độ cao ban đầu h₀ và khối lượng m.',
      'Nhấn START để theo dõi cột năng lượng W_đ và W_t biến thiên nhưng tổng cơ năng W giữ nguyên.',
    ],
    params: [
      { key: 'h0', labelVi: 'Độ cao ban đầu h₀', labelEn: 'Initial Height h₀', unit: 'm', min: 1, max: 10, step: 0.5, defaultValue: 6 },
      { key: 'm', labelVi: 'Khối lượng m', labelEn: 'Mass m', unit: 'kg', min: 0.5, max: 10, step: 0.5, defaultValue: 2 },
      { key: 'g', labelVi: 'Gia tốc g', labelEn: 'Gravity g', unit: 'm/s²', min: 5, max: 15, step: 0.1, defaultValue: 9.8 },
    ],
    quizQuestion: {
      questionVi: 'Khi vật trượt từ đỉnh máng cong xuống đáy (bỏ qua ma sát), đại lượng nào tăng lên?',
      options: ['Thế năng trọng trường', 'Động năng', 'Tổng cơ năng', 'Khối lượng'],
      correctIndex: 1,
      explanationVi: 'Độ cao h giảm làm thế năng giảm, toàn bộ phần thế năng giảm chuyển hóa thành động năng.',
    },
    computeMetrics: (p, t) => {
      const omega = Math.sqrt(p.g / Math.max(1, p.h0));
      const h = p.h0 * 0.5 * (1 + Math.cos(omega * t));
      const total = p.m * p.g * p.h0;
      const wp = p.m * p.g * h;
      const wk = Math.max(0, total - wp);
      const v = Math.sqrt((2 * wk) / p.m);
      return [
        { labelVi: 'Độ cao h', symbol: 'h', value: h.toFixed(2), unit: 'm' },
        { labelVi: 'Thế năng', symbol: 'W_t', value: wp.toFixed(2), unit: 'J' },
        { labelVi: 'Động năng', symbol: 'W_đ', value: wk.toFixed(2), unit: 'J' },
        { labelVi: 'Cơ năng toàn phần', symbol: 'W', value: total.toFixed(2), unit: 'J' },
        { labelVi: 'Tốc độ', symbol: 'v', value: v.toFixed(2), unit: 'm/s' },
      ];
    },
    getObservationVi: (p) => `Tổng cơ năng bảo toàn bằng ${(p.m * p.g * p.h0).toFixed(2)} J; tốc độ cực đại tại đáy là √(2gh₀) = ${Math.sqrt(2 * p.g * p.h0).toFixed(2)} m/s.`,
  },
  {
    id: 'lab_momentum',
    number: 4,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Định luật bảo toàn động lượng',
    titleEn: 'Conservation of Momentum',
    summaryVi: 'Khảo sát hai xe va chạm mềm (dính vào nhau) trên đệm khí không ma sát để kiểm chứng bảo toàn động lượng.',
    formulaLatex: 'm_1\\vec{v}_1 + m_2\\vec{v}_2 = (m_1 + m_2)\\vec{v}',
    formulaId: 'f_momentum_cons',
    guideVi: [
      'Thiết lập khối lượng và vận tốc ban đầu của hai xe.',
      'Quan sát tổng động lượng trước và sau va chạm mềm.',
    ],
    params: [
      { key: 'm1', labelVi: 'Khối lượng m₁', labelEn: 'Mass m₁', unit: 'kg', min: 1, max: 10, step: 0.5, defaultValue: 3 },
      { key: 'v1', labelVi: 'Vận tốc v₁', labelEn: 'Velocity v₁', unit: 'm/s', min: 1, max: 10, step: 0.5, defaultValue: 6 },
      { key: 'm2', labelVi: 'Khối lượng m₂', labelEn: 'Mass m₂', unit: 'kg', min: 1, max: 10, step: 0.5, defaultValue: 3 },
      { key: 'v2', labelVi: 'Vận tốc v₂', labelEn: 'Velocity v₂', unit: 'm/s', min: -10, max: 5, step: 0.5, defaultValue: 0 },
    ],
    quizQuestion: {
      questionVi: 'Trong hệ cô lập, đại lượng nào luôn được bảo toàn trong mọi loại va chạm?',
      options: ['Động năng', 'Tổng động lượng', 'Vận tốc từng vật', 'Thế năng'],
      correctIndex: 1,
      explanationVi: 'Tổng động lượng của hệ cô lập luôn bảo toàn bất kể va chạm đàn hồi hay không đàn hồi.',
    },
    computeMetrics: (p) => {
      const pTotal = p.m1 * p.v1 + p.m2 * p.v2;
      const vAfter = pTotal / (p.m1 + p.m2);
      const ekBefore = 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2;
      const ekAfter = 0.5 * (p.m1 + p.m2) * vAfter * vAfter;
      return [
        { labelVi: 'Động lượng tổng', symbol: 'p_tổng', value: pTotal.toFixed(2), unit: 'kg·m/s' },
        { labelVi: 'Vận tốc sau va chạm', symbol: 'v', value: vAfter.toFixed(2), unit: 'm/s' },
        { labelVi: 'Động năng trước', symbol: 'W_đ1', value: ekBefore.toFixed(2), unit: 'J' },
        { labelVi: 'Động năng sau', symbol: 'W_đ2', value: ekAfter.toFixed(2), unit: 'J' },
      ];
    },
    getObservationVi: (p) => {
      const pTotal = p.m1 * p.v1 + p.m2 * p.v2;
      const vAfter = pTotal / (p.m1 + p.m2);
      return `Động lượng trước và sau va chạm đều bằng ${pTotal.toFixed(2)} kg·m/s; vận tốc chung sau va chạm là ${vAfter.toFixed(2)} m/s.`;
    },
  },
  {
    id: 'lab_circular_motion',
    number: 5,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Chuyển động tròn đều & Lực hướng tâm',
    titleEn: 'Uniform Circular Motion',
    summaryVi: 'Trực quan hóa vector vận tốc tiếp tuyến, gia tốc hướng tâm và lực hướng tâm khi vật chuyển động tròn đều.',
    formulaLatex: 'a_{ht} = \\omega^2 R = \\frac{v^2}{R}, \\quad F_{ht} = m \\omega^2 R',
    formulaId: 'f_centripetal',
    guideVi: [
      'Thay đổi bán kính quỹ đạo R, tốc độ góc ω và khối lượng m.',
      'Quan sát hướng vuông góc giữa vector vận tốc dài v và vector lực hướng tâm F_ht.',
    ],
    params: [
      { key: 'R', labelVi: 'Bán kính R', labelEn: 'Radius R', unit: 'm', min: 0.5, max: 5, step: 0.25, defaultValue: 2 },
      { key: 'omega', labelVi: 'Tốc độ góc ω', labelEn: 'Angular Speed ω', unit: 'rad/s', min: 0.5, max: 8, step: 0.25, defaultValue: 2.5 },
      { key: 'm', labelVi: 'Khối lượng m', labelEn: 'Mass m', unit: 'kg', min: 0.5, max: 5, step: 0.5, defaultValue: 1.5 },
    ],
    quizQuestion: {
      questionVi: 'Trong chuyển động tròn đều, vector gia tốc hướng tâm luôn:',
      options: ['Cùng phương với vector vận tốc', 'Hướng vào tâm quỹ đạo', 'Có độ lớn bằng 0', 'Hướng ra ngoài tâm'],
      correctIndex: 1,
      explanationVi: 'Gia tốc hướng tâm luôn hướng vào tâm quỹ đạo và vuông góc với vector vận tốc tiếp tuyến.',
    },
    computeMetrics: (p) => {
      const v = p.omega * p.R;
      const aht = p.omega * p.omega * p.R;
      const fht = p.m * aht;
      const T = (2 * Math.PI) / p.omega;
      return [
        { labelVi: 'Tốc độ dài', symbol: 'v', value: v.toFixed(2), unit: 'm/s' },
        { labelVi: 'Gia tốc hướng tâm', symbol: 'a_ht', value: aht.toFixed(2), unit: 'm/s²' },
        { labelVi: 'Lực hướng tâm', symbol: 'F_ht', value: fht.toFixed(2), unit: 'N' },
        { labelVi: 'Chu kỳ quay', symbol: 'T', value: T.toFixed(2), unit: 's' },
      ];
    },
    getObservationVi: (p) => `Lực hướng tâm F_ht = ${(p.m * p.omega * p.omega * p.R).toFixed(2)} N luôn hướng vào tâm để giữ vật đi trên quỹ đạo tròn bán kính ${p.R} m.`,
  },
  {
    id: 'lab_collisions',
    number: 6,
    group: 'mechanics',
    grade: 10,
    titleVi: 'Va chạm đàn hồi và không đàn hồi',
    titleEn: 'Elastic & Inelastic Collisions',
    summaryVi: 'So sánh trực tiếp va chạm đàn hồi (e = 1) và va chạm không đàn hồi (e < 1) qua hệ số hồi phục e.',
    formulaLatex: 'v_1\' = \\frac{(m_1 - e m_2)v_1 + m_2(1+e)v_2}{m_1 + m_2}',
    formulaId: 'f_collision',
    guideVi: [
      'Đặt hệ số hồi phục e = 1 cho va chạm đàn hồi hoàn toàn hoặc e = 0 cho va chạm mềm.',
      'Kiểm tra phần động năng bị hao hụt ΔW_đ khi e < 1.',
    ],
    params: [
      { key: 'm1', labelVi: 'Khối lượng m₁', labelEn: 'Mass m₁', unit: 'kg', min: 1, max: 10, step: 0.5, defaultValue: 2 },
      { key: 'v1', labelVi: 'Vận tốc v₁', labelEn: 'Velocity v₁', unit: 'm/s', min: 1, max: 10, step: 0.5, defaultValue: 5 },
      { key: 'm2', labelVi: 'Khối lượng m₂', labelEn: 'Mass m₂', unit: 'kg', min: 1, max: 10, step: 0.5, defaultValue: 4 },
      { key: 'e', labelVi: 'Hệ số hồi phục e', labelEn: 'Restitution e', unit: '', min: 0, max: 1, step: 0.1, defaultValue: 1 },
    ],
    quizQuestion: {
      questionVi: 'Trong va chạm đàn hồi hoàn toàn (e = 1) của hệ cô lập:',
      options: ['Chỉ động lượng bảo toàn', 'Chỉ động năng bảo toàn', 'Cả động lượng và động năng đều bảo toàn', 'Cả hai đều giảm'],
      correctIndex: 2,
      explanationVi: 'Va chạm đàn hồi hoàn toàn bảo toàn cả tổng động lượng lẫn tổng động năng của hệ.',
    },
    computeMetrics: (p) => {
      const v2 = 0;
      const v1p = ((p.m1 - p.e * p.m2) * p.v1 + p.m2 * (1 + p.e) * v2) / (p.m1 + p.m2);
      const v2p = ((p.m2 - p.e * p.m1) * v2 + p.m1 * (1 + p.e) * p.v1) / (p.m1 + p.m2);
      const ek1 = 0.5 * p.m1 * p.v1 * p.v1;
      const ek2 = 0.5 * p.m1 * v1p * v1p + 0.5 * p.m2 * v2p * v2p;
      return [
        { labelVi: 'Vận tốc v₁\'', symbol: 'v₁\'', value: v1p.toFixed(2), unit: 'm/s' },
        { labelVi: 'Vận tốc v₂\'', symbol: 'v₂\'', value: v2p.toFixed(2), unit: 'm/s' },
        { labelVi: 'Độ hụt động năng', symbol: 'ΔW_đ', value: Math.max(0, ek1 - ek2).toFixed(2), unit: 'J' },
      ];
    },
    getObservationVi: (p) => p.e === 1 ? 'Hệ số e = 1: Va chạm đàn hồi hoàn toàn, động năng được bảo toàn (ΔW_đ = 0 J).' : `Hệ số e = ${p.e}: Một phần động năng chuyển hóa thành nhiệt năng và biến dạng.`,
  },

  // GROUP 2: OSCILLATIONS & WAVES (7 - 10)
  {
    id: 'lab_spring_pendulum',
    number: 7,
    group: 'oscillations_waves',
    grade: 11,
    titleVi: 'Con lắc lò xo dao động điều hòa',
    titleEn: 'Harmonic Spring Pendulum',
    summaryVi: 'Mô phỏng con lắc lò xo dao động điều hòa theo phương ngang, đồ thị li độ x(t), vận tốc và gia tốc tức thời.',
    formulaLatex: 'T = 2\\pi\\sqrt{\\frac{m}{k}}, \\quad x = A\\cos(\\omega t)',
    formulaId: 'f_spring_period',
    guideVi: [
      'Thay đổi khối lượng m, độ cứng lò xo k và biên độ A.',
      'Quan sát chu kỳ T = 2π√(m/k) thay đổi ngay trên chuyển động thực tế của vật và đồ thị x(t).',
    ],
    params: [
      { key: 'm', labelVi: 'Khối lượng m', labelEn: 'Mass m', unit: 'kg', min: 0.1, max: 5, step: 0.1, defaultValue: 0.5 },
      { key: 'k', labelVi: 'Độ cứng k', labelEn: 'Spring Constant k', unit: 'N/m', min: 5, max: 100, step: 5, defaultValue: 20 },
      { key: 'A', labelVi: 'Biên độ A', labelEn: 'Amplitude A', unit: 'cm', min: 2, max: 15, step: 1, defaultValue: 8 },
    ],
    quizQuestion: {
      questionVi: 'Chu kỳ dao động điều hòa của con lắc lò xo phụ thuộc vào:',
      options: ['Biên độ dao động A', 'Khối lượng m và độ cứng k', 'Gia tốc trọng trường g', 'Cách kích thích dao động'],
      correctIndex: 1,
      explanationVi: 'T = 2π√(m/k) chỉ phụ thuộc vào đặc tính của hệ (m và k), không phụ thuộc biên độ A.',
    },
    computeMetrics: (p, t) => {
      const omega = Math.sqrt(p.k / p.m);
      const T = (2 * Math.PI) / omega;
      const f = 1 / T;
      const x = p.A * Math.cos(omega * t); // cm
      const v = -omega * (p.A / 100) * Math.sin(omega * t); // m/s
      const a = -omega * omega * (x / 100); // m/s^2
      return [
        { labelVi: 'Chu kỳ', symbol: 'T', value: T.toFixed(3), unit: 's' },
        { labelVi: 'Tần số góc', symbol: 'ω', value: omega.toFixed(2), unit: 'rad/s' },
        { labelVi: 'Tần số', symbol: 'f', value: f.toFixed(2), unit: 'Hz' },
        { labelVi: 'Li độ x', symbol: 'x', value: x.toFixed(2), unit: 'cm' },
        { labelVi: 'Vận tốc v', symbol: 'v', value: v.toFixed(2), unit: 'm/s' },
        { labelVi: 'Gia tốc a', symbol: 'a', value: a.toFixed(2), unit: 'm/s²' },
      ];
    },
    getObservationVi: (p) => {
      const T = 2 * Math.PI * Math.sqrt(p.m / p.k);
      return `Chu kỳ lý tưởng T = 2π√(${p.m}/${p.k}) = ${T.toFixed(3)} s. Tăng m hoặc giảm k đều làm tăng chu kỳ T.`;
    },
  },
  {
    id: 'lab_simple_pendulum',
    number: 8,
    group: 'oscillations_waves',
    grade: 11,
    titleVi: 'Con lắc đơn',
    titleEn: 'Simple Pendulum',
    summaryVi: 'Khảo sát dao động của con lắc đơn với chiều dài dây l, gia tốc trọng trường g và góc lệch ban đầu α₀.',
    formulaLatex: 'T = 2\\pi\\sqrt{\\frac{l}{g}} \\quad (\\alpha_0 \\le 10^\\circ)',
    formulaId: 'f_simple_pendulum',
    guideVi: [
      'Điều chỉnh chiều dài dây treo l, gia tốc g và góc lệch ban đầu α₀.',
      'Chú ý điều kiện góc lệch nhỏ α₀ ≤ 10° để con lắc dao động điều hòa.',
    ],
    params: [
      { key: 'l', labelVi: 'Chiều dài dây l', labelEn: 'Length l', unit: 'm', min: 0.2, max: 3, step: 0.1, defaultValue: 1.0 },
      { key: 'g', labelVi: 'Gia tốc g', labelEn: 'Gravity g', unit: 'm/s²', min: 1.6, max: 15, step: 0.2, defaultValue: 9.8 },
      { key: 'alpha0', labelVi: 'Góc lệch α₀', labelEn: 'Initial Angle α₀', unit: '°', min: 2, max: 30, step: 1, defaultValue: 8 },
    ],
    quizQuestion: {
      questionVi: 'Công thức T = 2π√(l/g) áp dụng cho con lắc đơn khi:',
      options: ['Góc lệch bất kỳ', 'Góc lệch nhỏ (thường α₀ ≤ 10°) và bỏ qua lực cản', 'Dây treo có độ đàn hồi lớn', 'Khối lượng vật rất lớn'],
      correctIndex: 1,
      explanationVi: 'Khi góc lệch nhỏ (α₀ ≤ 10°), sinα ≈ α (rad) nên dao động có thể coi gần đúng là dao động điều hòa.',
    },
    computeMetrics: (p, t) => {
      const omega = Math.sqrt(p.g / p.l);
      const T = (2 * Math.PI) / omega;
      const alpha = p.alpha0 * Math.cos(omega * t);
      return [
        { labelVi: 'Chu kỳ (gần đúng)', symbol: 'T', value: T.toFixed(3), unit: 's' },
        { labelVi: 'Tần số góc', symbol: 'ω', value: omega.toFixed(2), unit: 'rad/s' },
        { labelVi: 'Góc lệch α(t)', symbol: 'α', value: alpha.toFixed(2), unit: '°' },
        { labelVi: 'Điều kiện góc nhỏ', symbol: 'α₀', value: p.alpha0 <= 10 ? 'Đạt (≤10°)' : 'Vượt >10°', unit: '' },
      ];
    },
    getObservationVi: (p) => {
      const T = 2 * Math.PI * Math.sqrt(p.l / p.g);
      return p.alpha0 <= 10
        ? `Với α₀ = ${p.alpha0}° ≤ 10°, dao động là điều hòa với chu kỳ T = ${T.toFixed(3)} s.`
        : `Lưu ý: α₀ = ${p.alpha0}° > 10°, dao động thực tế lệch khỏi mô hình điều hòa lý tưởng T = 2π√(l/g).`;
    },
  },
  {
    id: 'lab_mech_wave',
    number: 9,
    group: 'oscillations_waves',
    grade: 11,
    titleVi: 'Sóng cơ truyền trên dây',
    titleEn: 'Mechanical Wave Propagation',
    summaryVi: 'Quan sát sóng ngang lan truyền theo trục Ox với phương trình u(x,t) = A·cos(ωt - 2πx/λ).',
    formulaLatex: '\\lambda = v \\cdot T = \\frac{v}{f}',
    formulaId: 'f_wave_speed',
    guideVi: [
      'Điều chỉnh tần số f, tốc độ truyền sóng v và biên độ A.',
      'Quan sát khoảng cách giữa hai đỉnh sóng liên tiếp chính là bước sóng λ.',
    ],
    params: [
      { key: 'f', labelVi: 'Tần số f', labelEn: 'Frequency f', unit: 'Hz', min: 0.5, max: 5, step: 0.5, defaultValue: 2 },
      { key: 'v', labelVi: 'Tốc độ truyền v', labelEn: 'Wave Speed v', unit: 'm/s', min: 1, max: 12, step: 0.5, defaultValue: 4 },
      { key: 'A', labelVi: 'Biên độ A', labelEn: 'Amplitude A', unit: 'cm', min: 1, max: 10, step: 1, defaultValue: 5 },
    ],
    quizQuestion: {
      questionVi: 'Khoảng cách ngắn nhất giữa hai điểm trên cùng phương truyền sóng dao động cùng pha là:',
      options: ['Một nửa bước sóng', 'Một phần tư bước sóng', 'Một bước sóng λ', 'Hai bước sóng'],
      correctIndex: 2,
      explanationVi: 'Bước sóng λ là khoảng cách giữa hai điểm gần nhau nhất trên phương truyền sóng dao động cùng pha.',
    },
    computeMetrics: (p) => {
      const lambda = p.v / p.f;
      const T = 1 / p.f;
      return [
        { labelVi: 'Bước sóng', symbol: 'λ', value: lambda.toFixed(2), unit: 'm' },
        { labelVi: 'Chu kỳ sóng', symbol: 'T', value: T.toFixed(2), unit: 's' },
        { labelVi: 'Tốc độ truyền', symbol: 'v', value: p.v.toFixed(2), unit: 'm/s' },
      ];
    },
    getObservationVi: (p) => `Tại tần số f = ${p.f} Hz và tốc độ v = ${p.v} m/s, bước sóng λ = ${(p.v / p.f).toFixed(2)} m.`,
  },
  {
    id: 'lab_wave_interference',
    number: 10,
    group: 'oscillations_waves',
    grade: 11,
    titleVi: 'Giao thoa sóng hai nguồn kết hợp',
    titleEn: 'Two-Source Wave Interference',
    summaryVi: 'Mô phỏng vân giao thoa cực đại và cực tiểu trên mặt nước từ hai nguồn đồng bộ S₁ và S₂.',
    formulaLatex: 'd_2 - d_1 = k\\lambda \\text{ (cực đại)}, \\quad d_2 - d_1 = (k + 0.5)\\lambda \\text{ (cực tiểu)}',
    formulaId: 'f_interference',
    guideVi: [
      'Thay đổi khoảng cách hai nguồn S₁S₂ và bước sóng λ.',
      'Đếm số đường hypebol cực đại giao thoa giữa hai nguồn.',
    ],
    params: [
      { key: 'S1S2', labelVi: 'Khoảng cách S₁S₂', labelEn: 'Source Distance', unit: 'cm', min: 6, max: 24, step: 1, defaultValue: 14 },
      { key: 'lambda', labelVi: 'Bước sóng λ', labelEn: 'Wavelength λ', unit: 'cm', min: 1.5, max: 6, step: 0.5, defaultValue: 3 },
      { key: 'f', labelVi: 'Tần số f', labelEn: 'Frequency f', unit: 'Hz', min: 1, max: 10, step: 1, defaultValue: 4 },
    ],
    quizQuestion: {
      questionVi: 'Với hai nguồn kết hợp cùng pha, điều kiện để tại M có cực đại giao thoa là:',
      options: ['d₂ - d₁ = (k + 0.5)λ', 'd₂ - d₁ = kλ', 'd₂ - d₁ = kλ/4', 'd₂ + d₁ = kλ'],
      correctIndex: 1,
      explanationVi: 'Hai sóng từ hai nguồn cùng pha tăng cường nhau khi hiệu đường đi d₂ - d₁ = kλ (k ∈ Z).',
    },
    computeMetrics: (p) => {
      const kMax = Math.floor((p.S1S2 - 0.001) / p.lambda);
      const numMax = 2 * kMax + 1;
      const numMin = 2 * Math.floor(p.S1S2 / p.lambda - 0.5 + 0.0001) + 2;
      return [
        { labelVi: 'Số cực đại trên S₁S₂', symbol: 'N_CĐ', value: String(numMax), unit: 'điểm' },
        { labelVi: 'Số cực tiểu trên S₁S₂', symbol: 'N_CT', value: String(Math.max(0, numMin)), unit: 'điểm' },
        { labelVi: 'Tốc độ truyền', symbol: 'v', value: (p.lambda * p.f).toFixed(1), unit: 'cm/s' },
      ];
    },
    getObservationVi: (p) => `Đoạn S₁S₂ = ${p.S1S2} cm với λ = ${p.lambda} cm tạo ra ${2 * Math.floor((p.S1S2 - 0.001) / p.lambda) + 1} đường cực đại giao thoa.`,
  },

  // GROUP 3: ELECTRICITY (11 - 14)
  {
    id: 'lab_ohm_law',
    number: 11,
    group: 'electricity',
    grade: 11,
    titleVi: 'Định luật Ohm & Đường đặc trưng Vôn-Ampe',
    titleEn: "Ohm's Law & V-I Curve",
    summaryVi: 'Đo cường độ dòng điện I theo hiệu điện thế U và vẽ đường đặc trưng Vôn-Ampe cho điện trở thuần R.',
    formulaLatex: 'I = \\frac{U}{R}, \\quad P = U \\cdot I = \\frac{U^2}{R}',
    formulaId: 'f_ohm_law',
    guideVi: [
      'Thay đổi hiệu điện thế nguồn U và giá trị điện trở R.',
      'Quan sát độ dốc đường đặc trưng I(U) và công suất tỏa nhiệt P.',
    ],
    params: [
      { key: 'U', labelVi: 'Hiệu điện thế U', labelEn: 'Voltage U', unit: 'V', min: 0, max: 24, step: 1, defaultValue: 12 },
      { key: 'R', labelVi: 'Điện trở R', labelEn: 'Resistance R', unit: 'Ω', min: 2, max: 50, step: 2, defaultValue: 10 },
    ],
    quizQuestion: {
      questionVi: 'Đồ thị biểu diễn sự phụ thuộc của cường độ dòng điện I vào hiệu điện thế U ở hai đầu điện trở thuần R là:',
      options: ['Đường parabol', 'Đường thẳng đi qua gốc tọa độ', 'Đường hypebol', 'Đường tròn'],
      correctIndex: 1,
      explanationVi: 'Vì I = U/R nên I tỉ lệ thuận với U; đồ thị I(U) là đường thẳng đi qua gốc tọa độ với hệ số góc 1/R.',
    },
    computeMetrics: (p) => {
      const I = p.U / p.R;
      const P = p.U * I;
      return [
        { labelVi: 'Cường độ dòng điện', symbol: 'I', value: I.toFixed(3), unit: 'A' },
        { labelVi: 'Công suất tỏa nhiệt', symbol: 'P', value: P.toFixed(2), unit: 'W' },
        { labelVi: 'Độ dẫn điện', symbol: 'G', value: (1 / p.R).toFixed(3), unit: 'S' },
      ];
    },
    getObservationVi: (p) => `Ở U = ${p.U} V và R = ${p.R} Ω, cường độ dòng điện là I = ${(p.U / p.R).toFixed(2)} A và công suất P = ${(p.U * p.U / p.R).toFixed(2)} W.`,
  },
  {
    id: 'lab_series_parallel',
    number: 12,
    group: 'electricity',
    grade: 11,
    titleVi: 'Mạch điện nối tiếp và song song',
    titleEn: 'Series & Parallel Circuits',
    summaryVi: 'So sánh điện trở tương đương, dòng điện và phân áp trong mạch mắc nối tiếp (chế độ 0) hoặc song song (chế độ 1).',
    formulaLatex: 'R_{nt} = R_1 + R_2, \\quad \\frac{1}{R_{ss}} = \\frac{1}{R_1} + \\frac{1}{R_2}',
    formulaId: 'f_equivalent_r',
    guideVi: [
      'Chuyển đổi giữa chế độ Mắc nối tiếp (0) và Mắc song song (1).',
      'Quan sát dòng điện qua từng điện trở và điện trở tương đương R_tđ.',
    ],
    params: [
      { key: 'mode', labelVi: 'Kiểu mắc (0: Nối tiếp, 1: Song song)', labelEn: 'Mode (0: Series, 1: Parallel)', unit: '', min: 0, max: 1, step: 1, defaultValue: 0 },
      { key: 'U', labelVi: 'Hiệu điện thế U', labelEn: 'Voltage U', unit: 'V', min: 3, max: 24, step: 1, defaultValue: 12 },
      { key: 'R1', labelVi: 'Điện trở R₁', labelEn: 'Resistor R₁', unit: 'Ω', min: 2, max: 30, step: 2, defaultValue: 6 },
      { key: 'R2', labelVi: 'Điện trở R₂', labelEn: 'Resistor R₂', unit: 'Ω', min: 2, max: 30, step: 2, defaultValue: 12 },
    ],
    quizQuestion: {
      questionVi: 'Khi mắc hai điện trở R₁ và R₂ song song, điện trở tương đương R_tđ luôn:',
      options: ['Lớn hơn R₁ + R₂', 'Nhỏ hơn từng điện trở thành phần', 'Bằng trung bình cộng', 'Bằng R₁ - R₂'],
      correctIndex: 1,
      explanationVi: 'Vì 1/R_tđ = 1/R₁ + 1/R₂ nên 1/R_tđ > 1/R₁ và 1/R_tđ > 1/R₂, suy ra R_tđ < min(R₁, R₂).',
    },
    computeMetrics: (p) => {
      const isParallel = p.mode >= 0.5;
      const req = isParallel ? (p.R1 * p.R2) / (p.R1 + p.R2) : p.R1 + p.R2;
      const iTotal = p.U / req;
      const i1 = isParallel ? p.U / p.R1 : iTotal;
      const i2 = isParallel ? p.U / p.R2 : iTotal;
      return [
        { labelVi: 'Điện trở tương đương', symbol: 'R_tđ', value: req.toFixed(2), unit: 'Ω' },
        { labelVi: 'Dòng điện mạch chính', symbol: 'I', value: iTotal.toFixed(2), unit: 'A' },
        { labelVi: 'Dòng qua R₁', symbol: 'I₁', value: i1.toFixed(2), unit: 'A' },
        { labelVi: 'Dòng qua R₂', symbol: 'I₂', value: i2.toFixed(2), unit: 'A' },
      ];
    },
    getObservationVi: (p) => p.mode >= 0.5
      ? `Mắc song song: U₁ = U₂ = ${p.U} V, R_tđ = ${((p.R1 * p.R2) / (p.R1 + p.R2)).toFixed(2)} Ω < min(R₁, R₂).`
      : `Mắc nối tiếp: I₁ = I₂ = ${(p.U / (p.R1 + p.R2)).toFixed(2)} A, R_tđ = ${(p.R1 + p.R2).toFixed(2)} Ω.`,
  },
  {
    id: 'lab_electric_field',
    number: 13,
    group: 'electricity',
    grade: 11,
    titleVi: 'Điện trường & Đường sức điện',
    titleEn: 'Electric Field & Field Lines',
    summaryVi: 'Khảo sát cường độ điện trường tổng hợp và hình dạng đường sức của hai điện tích điểm q₁, q₂.',
    formulaLatex: 'E = k\\frac{|q|}{\\varepsilon r^2}, \\quad \\vec{E} = \\vec{E}_1 + \\vec{E}_2',
    formulaId: 'f_electric_field',
    guideVi: [
      'Thay đổi độ lớn và dấu của hai điện tích q₁, q₂.',
      'Quan sát đường sức đi ra từ điện tích dương và đi vào điện tích âm.',
    ],
    params: [
      { key: 'q1', labelVi: 'Điện tích q₁', labelEn: 'Charge q₁', unit: 'μC', min: -10, max: 10, step: 1, defaultValue: 4 },
      { key: 'q2', labelVi: 'Điện tích q₂', labelEn: 'Charge q₂', unit: 'μC', min: -10, max: 10, step: 1, defaultValue: -4 },
      { key: 'd', labelVi: 'Khoảng cách d', labelEn: 'Distance d', unit: 'cm', min: 10, max: 40, step: 2, defaultValue: 20 },
    ],
    quizQuestion: {
      questionVi: 'Vector cường độ điện trường gây bởi điện tích điểm dương q > 0 tại điểm M có chiều:',
      options: ['Hướng vào điện tích q', 'Hướng ra xa điện tích q', 'Vuông góc với đường nối qM', 'Không xác định'],
      correctIndex: 1,
      explanationVi: 'Điện tích dương sinh ra điện trường hướng ra xa nó; điện tích âm sinh ra điện trường hướng vào nó.',
    },
    computeMetrics: (p) => {
      const k = 9e9;
      const r = (p.d / 100) / 2;
      const e1 = (k * Math.abs(p.q1) * 1e-6) / (r * r) * (p.q1 >= 0 ? 1 : -1);
      const e2 = (k * Math.abs(p.q2) * 1e-6) / (r * r) * (p.q2 >= 0 ? -1 : 1);
      const eMid = Math.abs(e1 + e2);
      const f = (k * Math.abs(p.q1 * p.q2) * 1e-12) / Math.pow(p.d / 100, 2);
      return [
        { labelVi: 'Cường độ E tại trung điểm', symbol: 'E_M', value: (eMid / 1e6).toFixed(2), unit: 'MV/m' },
        { labelVi: 'Lực tương tác Coulomb', symbol: 'F', value: f.toFixed(2), unit: 'N' },
      ];
    },
    getObservationVi: (p) => p.q1 * p.q2 < 0
      ? 'Hai điện tích trái dấu: Đường sức điện xuất phát từ điện tích dương và kết thúc tại điện tích âm.'
      : 'Hai điện tích cùng dấu: Các đường sức đẩy nhau ra xa, tồn tại điểm triệt tiêu điện trường trên đoạn nối.',
  },
  {
    id: 'lab_capacitor',
    number: 14,
    group: 'electricity',
    grade: 11,
    titleVi: 'Tụ điện – Quá trình nạp điện',
    titleEn: 'Capacitor Charging RC',
    summaryVi: 'Theo dõi quá trình nạp điện cho tụ điện qua điện trở R, hằng số thời gian τ = RC và năng lượng điện trường.',
    formulaLatex: 'u_C(t) = U_0\\left(1 - e^{-t/(RC)}\\right), \\quad W = \\frac{1}{2}CU^2',
    formulaId: 'f_capacitor_energy',
    guideVi: [
      'Điều chỉnh điện dung C, điện trở R và hiệu điện thế nguồn U₀.',
      'Nhấn START để xem đồ thị u_C(t) tiến dần đến U₀ và năng lượng tích trữ tăng lên.',
    ],
    params: [
      { key: 'C', labelVi: 'Điện dung C', labelEn: 'Capacitance C', unit: 'μF', min: 10, max: 500, step: 10, defaultValue: 100 },
      { key: 'R', labelVi: 'Điện trở R', labelEn: 'Resistance R', unit: 'kΩ', min: 1, max: 50, step: 1, defaultValue: 10 },
      { key: 'U0', labelVi: 'Nguồn U₀', labelEn: 'Source U₀', unit: 'V', min: 3, max: 24, step: 1, defaultValue: 12 },
    ],
    quizQuestion: {
      questionVi: 'Năng lượng điện trường tích trữ trong tụ điện điện dung C ở hiệu điện thế U là:',
      options: ['W = CU', 'W = ½CU²', 'W = CU²', 'W = Q²/(2U)'],
      correctIndex: 1,
      explanationVi: 'Năng lượng của tụ điện được tính bằng W = ½CU² = ½QU = Q²/(2C).',
    },
    computeMetrics: (p, t) => {
      const tau = (p.R * 1000) * (p.C * 1e-6);
      const uC = p.U0 * (1 - Math.exp(-t / tau));
      const q = (p.C * 1e-6) * uC * 1e3; // mC
      const w = 0.5 * (p.C * 1e-6) * uC * uC * 1e3; // mJ
      return [
        { labelVi: 'Hằng số thời gian', symbol: 'τ = RC', value: tau.toFixed(2), unit: 's' },
        { labelVi: 'Hiệu điện thế tụ', symbol: 'u_C', value: uC.toFixed(2), unit: 'V' },
        { labelVi: 'Điện tích trên tụ', symbol: 'q', value: q.toFixed(3), unit: 'mC' },
        { labelVi: 'Năng lượng tích trữ', symbol: 'W', value: w.toFixed(3), unit: 'mJ' },
      ];
    },
    getObservationVi: (p) => `Hằng số thời gian τ = RC = ${((p.R * 1000) * (p.C * 1e-6)).toFixed(2)} s; sau khoảng 5τ tụ được nạp gần như đầy (99.3%).`,
  },

  // GROUP 4: THERMODYNAMICS (15 - 16)
  {
    id: 'lab_heat_transfer',
    number: 15,
    group: 'thermodynamics',
    grade: 12,
    titleVi: 'Sự truyền nhiệt & Cân bằng nhiệt',
    titleEn: 'Heat Transfer & Thermal Equilibrium',
    summaryVi: 'Trộn hai khối chất ở nhiệt độ ban đầu T₁ và T₂ để xác định nhiệt độ cân bằng nhiệt.',
    formulaLatex: 'Q_{\\text{tỏa}} = Q_{\\text{thu}} \\Rightarrow T_{cb} = \\frac{m_1 c_1 T_1 + m_2 c_2 T_2}{m_1 c_1 + m_2 c_2}',
    formulaId: 'f_heat_q',
    guideVi: [
      'Chọn khối lượng và nhiệt độ ban đầu của vật nóng (1) và nước lạnh (2).',
      'Nhấn START để quan sát sự tiệm cận về nhiệt độ cân bằng T_cb.',
    ],
    params: [
      { key: 'm1', labelVi: 'Khối lượng nước nóng m₁', labelEn: 'Hot Mass m₁', unit: 'kg', min: 0.5, max: 5, step: 0.5, defaultValue: 1 },
      { key: 'T1', labelVi: 'Nhiệt độ ban đầu t₁', labelEn: 'Temp t₁', unit: '°C', min: 40, max: 100, step: 2, defaultValue: 80 },
      { key: 'm2', labelVi: 'Khối lượng nước lạnh m₂', labelEn: 'Cold Mass m₂', unit: 'kg', min: 0.5, max: 5, step: 0.5, defaultValue: 2 },
      { key: 'T2', labelVi: 'Nhiệt độ ban đầu t₂', labelEn: 'Temp t₂', unit: '°C', min: 10, max: 35, step: 1, defaultValue: 20 },
    ],
    quizQuestion: {
      questionVi: 'Trong quá trình trao đổi nhiệt giữa hai vật cô lập, nhiệt năng tự truyền từ:',
      options: ['Vật có khối lượng lớn sang nhỏ', 'Vật có nhiệt độ cao sang vật có nhiệt độ thấp', 'Vật có nhiệt dung riêng cao sang thấp', 'Cả hai chiều bằng nhau'],
      correctIndex: 1,
      explanationVi: 'Nhiệt tự truyền từ vật có nhiệt độ cao hơn sang vật có nhiệt độ thấp hơn cho tới khi cân bằng nhiệt.',
    },
    computeMetrics: (p, t) => {
      const c = 4200;
      const tEq = (p.m1 * p.T1 + p.m2 * p.T2) / (p.m1 + p.m2);
      const factor = 1 - Math.exp(-t * 0.6);
      const t1Now = p.T1 - (p.T1 - tEq) * factor;
      const t2Now = p.T2 + (tEq - p.T2) * factor;
      const q = p.m2 * c * (tEq - p.T2) / 1000; // kJ
      return [
        { labelVi: 'Nhiệt độ cân bằng', symbol: 't_cb', value: tEq.toFixed(1), unit: '°C' },
        { labelVi: 'Nhiệt độ khối 1', symbol: 't₁(t)', value: t1Now.toFixed(1), unit: '°C' },
        { labelVi: 'Nhiệt độ khối 2', symbol: 't₂(t)', value: t2Now.toFixed(1), unit: '°C' },
        { labelVi: 'Nhiệt lượng trao đổi', symbol: 'Q', value: q.toFixed(1), unit: 'kJ' },
      ];
    },
    getObservationVi: (p) => `Nhiệt độ cân bằng lý thuyết đạt ${((p.m1 * p.T1 + p.m2 * p.T2) / (p.m1 + p.m2)).toFixed(1)} °C khi Q_tỏa = Q_thu.`,
  },
  {
    id: 'lab_ideal_gas',
    number: 16,
    group: 'thermodynamics',
    grade: 12,
    titleVi: 'Biến đổi trạng thái khí lý tưởng',
    titleEn: 'Ideal Gas Laws (Boyle / Charles)',
    summaryVi: 'Khảo sát xi-lanh khí lý tưởng với định luật Boyle (đẳng nhiệt) và phương trình Clapeyron pV = nRT.',
    formulaLatex: '\\frac{p_1 V_1}{T_1} = \\frac{p_2 V_2}{T_2}, \\quad pV = nRT',
    formulaId: 'f_ideal_gas',
    guideVi: [
      'Điều chỉnh thể tích V (nén/dãn piston) và nhiệt độ T.',
      'Quan sát mật độ va chạm phân tử và sự biến thiên áp suất p trên đồ thị p-V.',
    ],
    params: [
      { key: 'n', labelVi: 'Số mol khí n', labelEn: 'Moles n', unit: 'mol', min: 0.5, max: 3, step: 0.5, defaultValue: 1 },
      { key: 'V', labelVi: 'Thể tích V', labelEn: 'Volume V', unit: 'lít', min: 5, max: 40, step: 1, defaultValue: 20 },
      { key: 'T', labelVi: 'Nhiệt độ tuyệt đối T', labelEn: 'Temperature T', unit: 'K', min: 200, max: 600, step: 10, defaultValue: 300 },
    ],
    quizQuestion: {
      questionVi: 'Trong quá trình đẳng nhiệt của một lượng khí lý tưởng xác định, nếu thể tích giảm 2 lần thì áp suất:',
      options: ['Giảm 2 lần', 'Tăng 2 lần', 'Không đổi', 'Tăng 4 lần'],
      correctIndex: 1,
      explanationVi: 'Theo định luật Boyle (T = const), p tỉ lệ nghịch với V: p₁V₁ = p₂V₂.',
    },
    computeMetrics: (p) => {
      const R = 8.31;
      const vm3 = p.V / 1000;
      const pressurePa = (p.n * R * p.T) / vm3;
      const pressureAtm = pressurePa / 101325;
      return [
        { labelVi: 'Áp suất khí (kPa)', symbol: 'p', value: (pressurePa / 1000).toFixed(2), unit: 'kPa' },
        { labelVi: 'Áp suất (atm)', symbol: 'p', value: pressureAtm.toFixed(2), unit: 'atm' },
        { labelVi: 'Tích p·V', symbol: 'pV', value: (pressurePa * vm3).toFixed(1), unit: 'J' },
      ];
    },
    getObservationVi: (p) => `Ở T = ${p.T} K và V = ${p.V} lít, áp suất khí đạt ${(((p.n * 8.31 * p.T) / (p.V / 1000)) / 1000).toFixed(2)} kPa.`,
  },

  // GROUP 5: MAGNETISM (17 - 20)
  {
    id: 'lab_magnetic_field_wire',
    number: 17,
    group: 'magnetism',
    grade: 12,
    titleVi: 'Từ trường quanh dòng điện thẳng',
    titleEn: 'Magnetic Field Around Current',
    summaryVi: 'Quan sát các đường sức từ đồng tâm quanh dây dẫn thẳng mang dòng điện và độ lớn cảm ứng từ B theo khoảng cách r.',
    formulaLatex: 'B = 2 \\cdot 10^{-7} \\frac{I}{r}',
    formulaId: 'f_mag_wire',
    guideVi: [
      'Thay đổi cường độ dòng điện I và khoảng cách điểm khảo sát r.',
      'Áp dụng quy tắc nắm tay phải để kiểm tra chiều đường sức từ.',
    ],
    params: [
      { key: 'I', labelVi: 'Cường độ dòng I', labelEn: 'Current I', unit: 'A', min: 1, max: 20, step: 1, defaultValue: 8 },
      { key: 'r', labelVi: 'Khoảng cách r', labelEn: 'Distance r', unit: 'cm', min: 2, max: 20, step: 1, defaultValue: 5 },
    ],
    quizQuestion: {
      questionVi: 'Đường sức từ do dòng điện thẳng dài vô hạn gây ra có dạng:',
      options: ['Đường thẳng song song dây', 'Các đường tròn đồng tâm nằm trong mặt phẳng vuông góc dây', 'Đường hypebol', 'Đường xoắn ốc'],
      correctIndex: 1,
      explanationVi: 'Đường sức từ của dòng điện thẳng là các đường tròn đồng tâm nằm trong mặt phẳng vuông góc với dây dẫn.',
    },
    computeMetrics: (p) => {
      const B = (2e-7 * p.I) / (p.r / 100);
      return [
        { labelVi: 'Cảm ứng từ B', symbol: 'B', value: (B * 1e6).toFixed(2), unit: 'μT' },
        { labelVi: 'Khoảng cách r', symbol: 'r', value: (p.r / 100).toFixed(2), unit: 'm' },
      ];
    },
    getObservationVi: (p) => `Tại cách dây ${p.r} cm với dòng I = ${p.I} A, cảm ứng từ B = ${(((2e-7 * p.I) / (p.r / 100)) * 1e6).toFixed(2)} μT.`,
  },
  {
    id: 'lab_magnetic_force',
    number: 18,
    group: 'magnetism',
    grade: 12,
    titleVi: 'Lực từ tác dụng lên đoạn dây dẫn',
    titleEn: 'Magnetic Force on Conductor',
    summaryVi: 'Kiểm nghiệm công thức lực từ F = B·I·l·sinα tác dụng lên thanh dẫn đặt trong từ trường đều.',
    formulaLatex: 'F = B \\cdot I \\cdot l \\cdot \\sin\\alpha',
    formulaId: 'f_laplace',
    guideVi: [
      'Thay đổi cảm ứng từ B, cường độ dòng I, chiều dài dây l và góc hợp bởi dây với đường sức α.',
      'Quan sát khi α = 0° thì lực từ triệt tiêu, khi α = 90° lực từ đạt cực đại.',
    ],
    params: [
      { key: 'B', labelVi: 'Cảm ứng từ B', labelEn: 'Magnetic Field B', unit: 'T', min: 0.1, max: 2, step: 0.1, defaultValue: 0.5 },
      { key: 'I', labelVi: 'Cường độ dòng I', labelEn: 'Current I', unit: 'A', min: 1, max: 10, step: 0.5, defaultValue: 4 },
      { key: 'l', labelVi: 'Chiều dài l', labelEn: 'Length l', unit: 'm', min: 0.1, max: 1, step: 0.1, defaultValue: 0.4 },
      { key: 'alpha', labelVi: 'Góc α', labelEn: 'Angle α', unit: '°', min: 0, max: 90, step: 5, defaultValue: 90 },
    ],
    quizQuestion: {
      questionVi: 'Lực từ tác dụng lên đoạn dây dẫn mang dòng điện đặt trong từ trường đều bằng 0 khi:',
      options: ['Dây vuông góc đường sức từ', 'Dây song song với đường sức từ', 'Dây hợp góc 45°', 'Cường độ dòng điện lớn'],
      correctIndex: 1,
      explanationVi: 'Khi dây song song đường sức từ (α = 0° hoặc 180°), sinα = 0 nên F = 0.',
    },
    computeMetrics: (p) => {
      const F = p.B * p.I * p.l * Math.sin((p.alpha * Math.PI) / 180);
      return [
        { labelVi: 'Độ lớn lực từ', symbol: 'F', value: F.toFixed(3), unit: 'N' },
        { labelVi: 'Lực cực đại (α=90°)', symbol: 'F_max', value: (p.B * p.I * p.l).toFixed(3), unit: 'N' },
      ];
    },
    getObservationVi: (p) => `Lực từ hiện tại F = ${(p.B * p.I * p.l * Math.sin((p.alpha * Math.PI) / 180)).toFixed(3)} N (quy tắc bàn tay trái xác định chiều).`,
  },
  {
    id: 'lab_em_induction',
    number: 19,
    group: 'magnetism',
    grade: 12,
    titleVi: 'Hiện tượng cảm ứng điện từ (Faraday)',
    titleEn: 'Electromagnetic Induction',
    summaryVi: 'Cho nam châm chuyển động tịnh tiến qua cuộn dây N vòng để quan sát từ thông biến thiên và suất điện động cảm ứng.',
    formulaLatex: 'e_c = -N\\frac{\\Delta\\Phi}{\\Delta t}, \\quad \\Phi = NBS\\cos\\alpha',
    formulaId: 'f_faraday',
    guideVi: [
      'Thay đổi số vòng dây N, tốc độ dao động của nam châm và cường độ từ trường B.',
      'Lưu ý: Khi nam châm đứng yên, ΔΦ/Δt = 0 nên kim điện kế chỉ 0.',
    ],
    params: [
      { key: 'N', labelVi: 'Số vòng dây N', labelEn: 'Turns N', unit: 'vòng', min: 10, max: 200, step: 10, defaultValue: 50 },
      { key: 'B', labelVi: 'Từ trường nam châm B', labelEn: 'Field B', unit: 'T', min: 0.1, max: 1.5, step: 0.1, defaultValue: 0.5 },
      { key: 'freq', labelVi: 'Tần số đưa nam châm', labelEn: 'Speed freq', unit: 'Hz', min: 0.2, max: 3, step: 0.2, defaultValue: 1 },
    ],
    quizQuestion: {
      questionVi: 'Suất điện động cảm ứng xuất hiện trong mạch kín tỉ lệ thuận với:',
      options: ['Từ thông cực đại', 'Tốc độ biến thiên từ thông qua mạch', 'Điện trở của mạch', 'Thời gian đóng mạch'],
      correctIndex: 1,
      explanationVi: 'Theo định luật Faraday, độ lớn suất điện động cảm ứng tỉ lệ thuận với tốc độ biến thiên từ thông |ΔΦ/Δt|.',
    },
    computeMetrics: (p, t) => {
      const S = 0.01; // 100 cm^2
      const omega = 2 * Math.PI * p.freq;
      const phi = p.N * p.B * S * Math.cos(omega * t);
      const ec = p.N * p.B * S * omega * Math.sin(omega * t);
      return [
        { labelVi: 'Từ thông tức thời', symbol: 'Φ', value: (phi * 1000).toFixed(2), unit: 'mWb' },
        { labelVi: 'Suất điện động cảm ứng', symbol: 'e_c', value: ec.toFixed(2), unit: 'V' },
        { labelVi: 'Biên độ suất điện động', symbol: 'E₀', value: (p.N * p.B * S * omega).toFixed(2), unit: 'V' },
      ];
    },
    getObservationVi: (p) => `Suất điện động cảm ứng cực đại E₀ = ${(p.N * p.B * 0.01 * 2 * Math.PI * p.freq).toFixed(2)} V; chiều dòng cảm ứng chống lại nguyên nhân sinh ra nó (Định luật Lenz).`,
  },
  {
    id: 'lab_transformer',
    number: 20,
    group: 'magnetism',
    grade: 12,
    titleVi: 'Máy phát điện & Máy biến áp lý tưởng',
    titleEn: 'Generator & Ideal Transformer',
    summaryVi: 'Khảo sát sự biến đổi điện áp xoay chiều qua máy biến áp với số vòng cuộn sơ cấp N₁ và thứ cấp N₂.',
    formulaLatex: '\\frac{U_1}{U_2} = \\frac{N_1}{N_2} = \\frac{I_2}{I_1}',
    formulaId: 'f_transformer',
    guideVi: [
      'Thay đổi điện áp vào hiệu dụng U₁, số vòng N₁ và N₂.',
      'Quan sát dạng sóng u₁(t) và u₂(t) cùng tỷ số tăng áp / hạ áp.',
    ],
    params: [
      { key: 'U1', labelVi: 'Điện áp vào U₁', labelEn: 'Primary U₁', unit: 'V', min: 12, max: 240, step: 12, defaultValue: 220 },
      { key: 'N1', labelVi: 'Số vòng sơ cấp N₁', labelEn: 'Primary Turns N₁', unit: 'vòng', min: 100, max: 2000, step: 100, defaultValue: 1000 },
      { key: 'N2', labelVi: 'Số vòng thứ cấp N₂', labelEn: 'Secondary Turns N₂', unit: 'vòng', min: 50, max: 2000, step: 50, defaultValue: 250 },
    ],
    quizQuestion: {
      questionVi: 'Một máy biến áp lý tưởng có N₁ = 1000 vòng, N₂ = 250 vòng. Đây là máy:',
      options: ['Tăng áp 4 lần', 'Hạ áp 4 lần', 'Tăng tần số 4 lần', 'Máy biến dòng một chiều'],
      correctIndex: 1,
      explanationVi: 'Vì N₂ < N₁ nên U₂ = U₁·(N₂/N₁) = U₁/4, đây là máy hạ áp 4 lần.',
    },
    computeMetrics: (p) => {
      const u2 = p.U1 * (p.N2 / p.N1);
      const ratio = p.N2 / p.N1;
      return [
        { labelVi: 'Điện áp ra hiệu dụng', symbol: 'U₂', value: u2.toFixed(1), unit: 'V' },
        { labelVi: 'Tỉ số biến áp', symbol: 'k', value: ratio.toFixed(2), unit: '' },
        { labelVi: 'Loại máy', symbol: '', value: p.N2 > p.N1 ? 'Tăng áp' : p.N2 < p.N1 ? 'Hạ áp' : 'Cách ly', unit: '' },
      ];
    },
    getObservationVi: (p) => `U₂ = ${(p.U1 * (p.N2 / p.N1)).toFixed(1)} V; tần số dòng điện xoay chiều không thay đổi qua máy biến áp.`,
  },

  // GROUP 6: OPTICS & NUCLEAR (21 - 24)
  {
    id: 'lab_convex_lens',
    number: 21,
    group: 'optics_nuclear',
    grade: 11,
    titleVi: 'Thấu kính hội tụ & Đường đi tia sáng',
    titleEn: 'Converging Lens Ray Optics',
    summaryVi: 'Dựng ảnh của vật sáng AB qua thấu kính hội tụ bằng 3 tia sáng đặc biệt và tính vị trí, độ phóng đại ảnh.',
    formulaLatex: '\\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d\'}, \\quad k = -\\frac{d\'}{d}',
    formulaId: 'f_thin_lens',
    guideVi: [
      'Thay đổi tiêu cự f > 0 và khoảng cách vật d.',
      'Quan sát trường hợp d > 2f, d = 2f, f < d < 2f (ảnh thật) và d < f (ảnh ảo lớn hơn vật).',
    ],
    params: [
      { key: 'f', labelVi: 'Tiêu cự f', labelEn: 'Focal Length f', unit: 'cm', min: 10, max: 40, step: 2, defaultValue: 20 },
      { key: 'd', labelVi: 'Khoảng cách vật d', labelEn: 'Object Distance d', unit: 'cm', min: 5, max: 80, step: 2, defaultValue: 35 },
      { key: 'h', labelVi: 'Chiều cao vật h', labelEn: 'Object Height h', unit: 'cm', min: 2, max: 10, step: 1, defaultValue: 5 },
    ],
    quizQuestion: {
      questionVi: 'Đặt vật sáng trước thấu kính hội tụ trong khoảng 0 < d < f sẽ thu được:',
      options: ['Ảnh thật, ngược chiều, nhỏ hơn vật', 'Ảnh thật, cùng chiều, lớn hơn vật', 'Ảnh ảo, cùng chiều, lớn hơn vật', 'Ảnh ảo, ngược chiều'],
      correctIndex: 2,
      explanationVi: 'Khi 0 < d < f, d\' = df/(d - f) < 0 (ảnh ảo) và k = -d\'/d > 1 (cùng chiều, lớn hơn vật).',
    },
    computeMetrics: (p) => {
      if (Math.abs(p.d - p.f) < 0.01) {
        return [
          { labelVi: 'Vị trí ảnh', symbol: 'd\'', value: '∞', unit: 'cm' },
          { labelVi: 'Tính chất ảnh', symbol: '', value: 'Ảnh ở vô cực', unit: '' },
        ];
      }
      const dp = (p.d * p.f) / (p.d - p.f);
      const k = -dp / p.d;
      return [
        { labelVi: 'Vị trí ảnh d\'', symbol: 'd\'', value: dp.toFixed(2), unit: 'cm' },
        { labelVi: 'Độ phóng đại k', symbol: 'k', value: k.toFixed(2), unit: '' },
        { labelVi: 'Tính chất ảnh', symbol: '', value: dp > 0 ? 'Ảnh thật, ngược chiều' : 'Ảnh ảo, cùng chiều', unit: '' },
      ];
    },
    getObservationVi: (p) => {
      if (Math.abs(p.d - p.f) < 0.01) return 'Vật đặt tại tiêu điểm F nên chùm tia ló là chùm song song.';
      const dp = (p.d * p.f) / (p.d - p.f);
      return dp > 0
        ? `Ảnh thật nằm sau thấu kính cách d' = ${dp.toFixed(1)} cm, ngược chiều vật.`
        : `Ảnh ảo nằm trước thấu kính (d' = ${dp.toFixed(1)} cm), cùng chiều và lớn hơn vật.`;
    },
  },
  {
    id: 'lab_concave_lens',
    number: 22,
    group: 'optics_nuclear',
    grade: 11,
    titleVi: 'Thấu kính phân kỳ',
    titleEn: 'Diverging Lens Ray Optics',
    summaryVi: 'Khảo sát sự tạo ảnh ảo cùng chiều, nhỏ hơn vật qua thấu kính phân kỳ với mọi vị trí vật thật.',
    formulaLatex: '\\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d\'} \\quad (f < 0)',
    formulaId: 'f_thin_lens',
    guideVi: [
      'Điều chỉnh độ lớn tiêu cự |f| và khoảng cách vật d.',
      'Quan sát chùm tia ló phân kỳ và đường kéo dài giao nhau tạo ảnh ảo.',
    ],
    params: [
      { key: 'fAbs', labelVi: 'Độ lớn tiêu cự |f|', labelEn: '|Focal Length|', unit: 'cm', min: 10, max: 40, step: 2, defaultValue: 20 },
      { key: 'd', labelVi: 'Khoảng cách vật d', labelEn: 'Object Distance d', unit: 'cm', min: 5, max: 80, step: 2, defaultValue: 30 },
      { key: 'h', labelVi: 'Chiều cao vật h', labelEn: 'Object Height h', unit: 'cm', min: 2, max: 10, step: 1, defaultValue: 6 },
    ],
    quizQuestion: {
      questionVi: 'Vật sáng thật đặt trước thấu kính phân kỳ luôn cho:',
      options: ['Ảnh thật nhỏ hơn vật', 'Ảnh ảo, cùng chiều, nhỏ hơn vật', 'Ảnh ảo, ngược chiều, lớn hơn vật', 'Ảnh thật lớn hơn vật'],
      correctIndex: 1,
      explanationVi: 'Với f < 0 và d > 0, luôn có d\' < 0 và 0 < k < 1 nên ảnh luôn ảo, cùng chiều và nhỏ hơn vật.',
    },
    computeMetrics: (p) => {
      const f = -p.fAbs;
      const dp = (p.d * f) / (p.d - f);
      const k = -dp / p.d;
      return [
        { labelVi: 'Tiêu cự f', symbol: 'f', value: String(f), unit: 'cm' },
        { labelVi: 'Vị trí ảnh d\'', symbol: 'd\'', value: dp.toFixed(2), unit: 'cm' },
        { labelVi: 'Độ phóng đại k', symbol: 'k', value: k.toFixed(2), unit: '' },
      ];
    },
    getObservationVi: (p) => {
      const f = -p.fAbs;
      const dp = (p.d * f) / (p.d - f);
      return `Thấu kính phân kỳ cho ảnh ảo tại d' = ${dp.toFixed(1)} cm, cùng chiều và cao bằng ${((-dp / p.d) * 100).toFixed(0)}% vật.`;
    },
  },
  {
    id: 'lab_refraction',
    number: 23,
    group: 'optics_nuclear',
    grade: 11,
    titleVi: 'Phản xạ & Khúc xạ ánh sáng',
    titleEn: 'Reflection & Refraction (Snell)',
    summaryVi: 'Kiểm chứng định luật khúc xạ ánh sáng n₁sin(i) = n₂sin(r) và hiện tượng phản xạ toàn phần khi n₁ > n₂.',
    formulaLatex: 'n_1\\sin i = n_2\\sin r, \\quad \\sin i_{gh} = \\frac{n_2}{n_1}',
    formulaId: 'f_snell',
    guideVi: [
      'Thay đổi chiết suất môi trường tới n₁, môi trường khúc xạ n₂ và góc tới i.',
      'Thử đặt n₁ > n₂ (ví dụ từ thủy tinh ra không khí) và tăng i vượt góc giới hạn i_gh để quan sát phản xạ toàn phần.',
    ],
    params: [
      { key: 'n1', labelVi: 'Chiết suất n₁', labelEn: 'Index n₁', unit: '', min: 1.0, max: 2.0, step: 0.05, defaultValue: 1.5 },
      { key: 'n2', labelVi: 'Chiết suất n₂', labelEn: 'Index n₂', unit: '', min: 1.0, max: 2.0, step: 0.05, defaultValue: 1.0 },
      { key: 'iDeg', labelVi: 'Góc tới i', labelEn: 'Incident Angle i', unit: '°', min: 0, max: 85, step: 1, defaultValue: 30 },
    ],
    quizQuestion: {
      questionVi: 'Hiện tượng phản xạ toàn phần chỉ có thể xảy ra khi ánh sáng truyền:',
      options: ['Từ môi trường chiết quang kém sang chiết quang hơn', 'Từ môi trường chiết quang hơn (n₁) sang kém hơn (n₂) với i ≥ i_gh', 'Theo phương vuông góc mặt phân cách', 'Trong chân không'],
      correctIndex: 1,
      explanationVi: 'Điều kiện cần và đủ của phản xạ toàn phần: n₁ > n₂ và góc tới i ≥ i_gh với sin(i_gh) = n₂/n₁.',
    },
    computeMetrics: (p) => {
      const sinR = (p.n1 * Math.sin((p.iDeg * Math.PI) / 180)) / p.n2;
      const tir = sinR >= 1;
      const rDeg = tir ? 'Phản xạ toàn phần' : `${((Math.asin(sinR) * 180) / Math.PI).toFixed(2)}°`;
      const igh = p.n1 > p.n2 ? `${((Math.asin(p.n2 / p.n1) * 180) / Math.PI).toFixed(2)}°` : 'Không có';
      return [
        { labelVi: 'Góc khúc xạ r', symbol: 'r', value: rDeg, unit: '' },
        { labelVi: 'Góc giới hạn', symbol: 'i_gh', value: igh, unit: '' },
      ];
    },
    getObservationVi: (p) => {
      const sinR = (p.n1 * Math.sin((p.iDeg * Math.PI) / 180)) / p.n2;
      return sinR >= 1
        ? `Góc tới i = ${p.iDeg}° ≥ i_gh: Xảy ra phản xạ toàn phần, không còn tia khúc xạ!`
        : `Tia sáng khúc xạ với góc r = ${((Math.asin(sinR) * 180) / Math.PI).toFixed(2)}°.`;
    },
  },
  {
    id: 'lab_radioactive_decay',
    number: 24,
    group: 'optics_nuclear',
    grade: 12,
    titleVi: 'Mô phỏng hiện tượng phóng xạ',
    titleEn: 'Radioactive Decay Simulation',
    summaryVi: 'Mô phỏng sự phân rã ngẫu nhiên của N₀ hạt nhân phóng xạ theo thời gian và kiểm nghiệm đường cong N(t) = N₀·2^(-t/T).',
    formulaLatex: 'N(t) = N_0 \\cdot 2^{-\\frac{t}{T}}, \\quad H(t) = \\lambda N(t)',
    formulaId: 'f_decay_law',
    guideVi: [
      'Thiết lập số hạt nhân ban đầu N₀ và chu kỳ bán rã T.',
      'Nhấn START để quan sát các hạt nhân phân rã theo thời gian và đối chiếu với đường cong lý thuyết.',
    ],
    params: [
      { key: 'N0', labelVi: 'Số hạt ban đầu N₀', labelEn: 'Initial Nuclei N₀', unit: 'hạt', min: 100, max: 400, step: 50, defaultValue: 200 },
      { key: 'T', labelVi: 'Chu kỳ bán rã T', labelEn: 'Half-life T', unit: 's', min: 2, max: 12, step: 1, defaultValue: 4 },
    ],
    quizQuestion: {
      questionVi: 'Sau khoảng thời gian t = 2T (2 chu kỳ bán rã), phần trăm số hạt nhân phóng xạ còn lại chưa phân rã là:',
      options: ['50%', '25%', '12.5%', '75%'],
      correctIndex: 1,
      explanationVi: 'N = N₀ · 2^(-2T/T) = N₀/4 = 25% số hạt ban đầu.',
    },
    computeMetrics: (p, t) => {
      const remaining = p.N0 * Math.pow(2, -t / p.T);
      const decayed = p.N0 - remaining;
      const lambda = Math.LN2 / p.T;
      return [
        { labelVi: 'Số hạt còn lại', symbol: 'N(t)', value: remaining.toFixed(0), unit: 'hạt' },
        { labelVi: 'Số hạt đã phân rã', symbol: 'ΔN', value: decayed.toFixed(0), unit: 'hạt' },
        { labelVi: 'Hằng số phóng xạ', symbol: 'λ', value: lambda.toFixed(3), unit: 's⁻¹' },
      ];
    },
    getObservationVi: (p, t) => `Sau t = ${t.toFixed(1)} s (${(t / p.T).toFixed(2)} chu kỳ bán rã), còn lại ${Math.round(p.N0 * Math.pow(2, -t / p.T))}/${p.N0} hạt nhân mẹ.`,
  },
];
