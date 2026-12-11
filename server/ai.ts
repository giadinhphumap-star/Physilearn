import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.ts';

const AI_MODEL = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getCurriculumContextSummary(): string {
  const formulas = db.prepare('SELECT id, grade, name_vi, latex, conditions_vi FROM formulas').all() as {
    id: string;
    grade: number;
    name_vi: string;
    latex: string;
    conditions_vi: string;
  }[];
  const problemTypes = db.prepare('SELECT id, grade, chapter_id, title_vi FROM problem_types').all() as {
    id: string;
    grade: number;
    chapter_id: string;
    title_vi: string;
  }[];
  return [
    'DANH SÁCH CÔNG THỨC ĐÃ KIỂM DUYỆT TRONG PHYSILEARN:',
    ...formulas.map((f) => `- [${f.id}] Lớp ${f.grade} | ${f.name_vi}: ${f.latex} (Điều kiện: ${f.conditions_vi})`),
    '',
    'DANH SÁCH DẠNG BÀI TRONG THƯ VIỆN VIDEO PHYSILEARN:',
    ...problemTypes.map((p) => `- [${p.id}] Lớp ${p.grade} | ${p.chapter_id} | ${p.title_vi}`),
  ].join('\n');
}

export async function runAiTutor(params: {
  mode: 'qa' | 'tutor' | 'solve' | 'analyze' | 'review';
  message: string;
  history: { role: 'user' | 'model'; text: string }[];
  imageBase64?: string;
  imageMimeType?: string;
  language?: 'vi' | 'en';
}) {
  const ai = getAiClient();
  const curriculum = getCurriculumContextSummary();

  const modeInstructions: Record<string, string> = {
    qa: 'CHẾ ĐỘ HỎI ĐÁP: Giải thích rõ ràng kiến thức Vật lý, định nghĩa, định luật và bản chất hiện tượng.',
    tutor: 'CHẾ ĐỘ GIA SƯ: Hướng dẫn từng bước nhỏ, đặt câu hỏi gợi mở giúp học sinh tự suy luận tìm lời giải trước khi đưa đáp số cuối.',
    solve: 'CHẾ ĐỘ GIẢI BÀI: Thực hiện đủ 8 bước: (1) Đọc đề, (2) Tóm tắt dữ kiện, (3) Đại lượng cần tìm, (4) Kiến thức liên quan, (5) Lựa chọn công thức & giải thích lý do, (6) Thay số & tính toán, (7) Kiểm tra đơn vị & tính hợp lý, (8) Kết luận.',
    analyze: 'CHẾ ĐỘ PHÂN TÍCH: Phân tích đồ thị, công thức, mối quan hệ tỷ lệ và các trường hợp giới hạn.',
    review: 'CHẾ ĐỘ ÔN TẬP: Đặt câu hỏi kiểm tra ngắn kèm nhận xét chi tiết câu trả lời của học sinh.',
  };

  const systemInstruction = `Bạn là Gia sư Vật lý AI chuyên sâu của nền tảng PHYSILEARN (chương trình THPT lớp 10, 11, 12 GDPT 2018).
Ngôn ngữ phản hồi ưu tiên: ${params.language === 'en' ? 'English (with standard physics notation)' : 'Tiếng Việt'}.
${modeInstructions[params.mode] || modeInstructions.qa}

QUY TẮC KHOA HỌC BẮT BUỘC:
1. TUYỆT ĐỐI không tự bịa dữ kiện, không tự bịa công thức. Nếu đề bài thiếu dữ kiện hoặc không rõ ràng, hãy nói rõ phần nào đang thiếu và yêu cầu học sinh bổ sung.
2. Luôn nêu rõ điều kiện áp dụng công thức (ví dụ với con lắc đơn T = 2π√(l/g) phải nêu điều kiện góc lệch nhỏ α₀ ≤ 10°; với con lắc lò xo T = 2π√(m/k) nêu điều kiện lò xo lý tưởng, dao động điều hòa).
3. Viết công thức toán học bằng LaTeX chuẩn đặt trong cặp $...$ (inline) hoặc $$...$$ (block).
4. Kiểm tra kỹ đơn vị SI trước khi thay số.
5. Tham chiếu các ID công thức hoặc ID dạng bài phù hợp từ kho dữ liệu đã kiểm duyệt dưới đây (nếu có liên quan) để hệ thống gắn link trực tiếp cho học sinh.

${curriculum}`;

  const contents = [
    ...params.history.slice(-10).map((h) => ({
      role: h.role,
      parts: [{ text: h.text }],
    })),
    {
      role: 'user' as const,
      parts: [
        ...(params.imageBase64 && params.imageMimeType
          ? [{ inlineData: { data: params.imageBase64, mimeType: params.imageMimeType } }]
          : []),
        { text: params.message },
      ],
    },
  ];

  const response = await ai.models.generateContent({
    model: AI_MODEL,
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          replyMarkdown: {
            type: Type.STRING,
            description: 'Câu trả lời đầy đủ định dạng Markdown + LaTeX ($...$ hoặc $$...$$).',
          },
          relatedFormulaIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Danh sách ID công thức liên quan từ kho PHYSILEARN (ví dụ f_spring_period).',
          },
          recommendedProblemTypeId: {
            type: Type.STRING,
            description: 'ID dạng bài phù hợp nhất trong PHYSILEARN (nếu có), hoặc chuỗi rỗng.',
          },
        },
        required: ['replyMarkdown', 'relatedFormulaIds', 'recommendedProblemTypeId'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as {
    replyMarkdown: string;
    relatedFormulaIds: string[];
    recommendedProblemTypeId: string;
  };
}

export async function extractVisionProblem(images: { base64: string; mimeType: string }[]) {
  const ai = getAiClient();
  const imageParts = images.map((img) => ({
    inlineData: { data: img.base64, mimeType: img.mimeType },
  }));

  const response = await ai.models.generateContent({
    model: AI_MODEL,
    contents: {
      parts: [
        ...imageParts,
        {
          text: `Hãy đọc và trích xuất chính xác đề bài tập Vật lý (hoặc bài làm của học sinh) từ hình ảnh trên.
Chú ý phân biệt các ký hiệu dễ nhầm lẫn: v và ν, x và ×, l và I, 0 và O, μ và u, Δ và d, độ C và Kelvin.
Nếu có hình vẽ, đồ thị, sơ đồ mạch điện hoặc thí nghiệm, hãy mô tả chính xác các đại lượng và giá trị nhìn thấy được trên hình.
TUYỆT ĐỐI KHÔNG tự suy diễn các chi tiết mờ hoặc không nhìn thấy được; nếu ảnh mờ hoặc thiếu dữ kiện, hãy đánh dấu needsConfirmation = true và ghi rõ vào warnings.`,
        },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          extractedText: { type: Type.STRING, description: 'Toàn bộ đề bài hoặc nội dung bài làm đã nhận diện, dùng LaTeX nếu có công thức.' },
          givenData: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Các dữ kiện đã cho kèm đơn vị.' },
          targetVariable: { type: Type.STRING, description: 'Đại lượng hoặc yêu cầu cần tìm.' },
          diagramAnalysis: { type: Type.STRING, description: 'Phân tích hình vẽ, đồ thị, sơ đồ mạch điện (nếu có).' },
          needsConfirmation: { type: Type.BOOLEAN, description: 'True nếu có chỗ mờ, ký hiệu dễ nhầm hoặc thiếu dữ kiện.' },
          warnings: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Cảnh báo độ rõ ảnh hoặc ký hiệu cần học sinh kiểm tra lại.' },
        },
        required: ['extractedText', 'givenData', 'targetVariable', 'diagramAnalysis', 'needsConfirmation', 'warnings'],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim()) as {
    extractedText: string;
    givenData: string[];
    targetVariable: string;
    diagramAnalysis: string;
    needsConfirmation: boolean;
    warnings: string[];
  };
}

export async function solveVisionProblem(params: {
  confirmedText: string;
  diagramAnalysis?: string;
  mode: 'detailed' | 'hints' | 'find_error' | 'concept';
  images?: { base64: string; mimeType: string }[];
}) {
  const ai = getAiClient();
  const curriculum = getCurriculumContextSummary();

  const modePrompt: Record<string, string> = {
    detailed: 'CHẾ ĐỘ 1 – GIẢI CHI TIẾT: Thực hiện đủ 5 bước (Phân tích đề → Tóm tắt dữ kiện → Xác định công thức & điều kiện áp dụng → Giải chi tiết từng bước & thay số → Kiểm tra kết quả, dấu và đơn vị).',
    hints: 'CHẾ ĐỘ 2 – GỢI Ý TỪNG BƯỚC: Không tiết lộ ngay đáp án cuối mà đưa ra chuỗi câu hỏi gợi ý, công thức cần dùng và hướng biến đổi để học sinh tự giải.',
    find_error: 'CHẾ ĐỘ 3 – CHỈ RA LỖI SAI: Phân tích bài làm của học sinh trong ảnh/văn bản, chỉ rõ bước nào đúng, bước nào sai (sai công thức, sai đơn vị, sai tính toán hay sai suy luận) và cách sửa đúng.',
    concept: 'CHẾ ĐỘ 4 – GIẢI THÍCH KIẾN THỨC: Giải thích sâu bản chất hiện tượng vật lý, lý thuyết nền tảng và điều kiện áp dụng công thức của bài toán này.',
  };

  const imageParts = (params.images ?? []).map((img) => ({
    inlineData: { data: img.base64, mimeType: img.mimeType },
  }));

  const response = await ai.models.generateContent({
    model: AI_MODEL,
    contents: {
      parts: [
        ...imageParts,
        {
          text: `${modePrompt[params.mode]}

Nội dung đề bài/bài làm đã được học sinh xác nhận:
"""
${params.confirmedText}
"""
${params.diagramAnalysis ? `Phân tích hình vẽ kèm theo: ${params.diagramAnalysis}` : ''}

Nếu thiếu dữ kiện bắt buộc để ra kết quả số, KHÔNG ĐƯỢC tự bịa số mà hãy giải theo chữ hoặc nêu rõ dữ kiện còn thiếu.
Trình bày công thức bằng LaTeX ($...$ và $$...$$). Đồng thời phân loại lớp học (10, 11, hoặc 12), chương, ID dạng bài phù hợp nhất và ID các công thức liên quan từ thư viện PHYSILEARN dưới đây:

${curriculum}`,
        },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          solutionMarkdown: { type: Type.STRING },
          detectedGrade: { type: Type.INTEGER },
          detectedChapterId: { type: Type.STRING },
          detectedProblemTypeId: { type: Type.STRING },
          relatedFormulaIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          similarPracticePrompt: { type: Type.STRING },
        },
        required: [
          'solutionMarkdown',
          'detectedGrade',
          'detectedChapterId',
          'detectedProblemTypeId',
          'relatedFormulaIds',
          'similarPracticePrompt',
        ],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim()) as {
    solutionMarkdown: string;
    detectedGrade: number;
    detectedChapterId: string;
    detectedProblemTypeId: string;
    relatedFormulaIds: string[];
    similarPracticePrompt: string;
  };
}

export async function generateStudyPlanInsight(summaryContext: string) {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: AI_MODEL,
    contents: `Dựa trên dữ liệu học tập THỰC TẾ dưới đây của học sinh THPT, hãy đưa ra phân tích ngắn gọn, chính xác (không bịa số liệu) về:
1. Nội dung cần ôn tập ưu tiên.
2. Dạng bài cần luyện thêm.
3. Công thức cần ghi nhớ.
4. Lộ trình học tiếp theo.

Dữ liệu thực tế:
${summaryContext}`,
  });
  return response.text ?? '';
}
