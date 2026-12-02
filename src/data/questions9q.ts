import type { AssessmentScores, InterpretationResult, SeverityLevel } from '../types/assessment';

export interface Question9QItem {
  key: keyof AssessmentScores;
  number: number;
  text: string;
  shortTitle: string;
}

export const QUESTIONS_9Q: Question9QItem[] = [
  {
    key: 'q1',
    number: 1,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณรู้สึกเบื่อ ไม่สนใจอยากทำอะไร',
    shortTitle: 'เบื่อ/ไม่สนใจทำอะไร',
  },
  {
    key: 'q2',
    number: 2,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณไม่สบายใจ ซึมเศร้า ท้อแท้',
    shortTitle: 'ไม่สบายใจ/ท้อแท้',
  },
  {
    key: 'q3',
    number: 3,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณหลับยาก หรือหลับๆ ตื่นๆ หรือหลับมากไป',
    shortTitle: 'ปัญหาการนอนหลับ',
  },
  {
    key: 'q4',
    number: 4,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณเหนื่อยง่ายหรือไม่ค่อยมีแรง',
    shortTitle: 'เหนื่อยง่าย/ไม่มีแรง',
  },
  {
    key: 'q5',
    number: 5,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณเบื่ออาหารหรือกินมากเกินไป',
    shortTitle: 'เบื่ออาหาร/กินมากไป',
  },
  {
    key: 'q6',
    number: 6,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณรู้สึกไม่ดีกับตนเอง คิดว่าตัวเองล้มเหลว หรือครอบครัวผิดหวัง จริงๆ',
    shortTitle: 'รู้สึกไม่ดีกับตนเอง',
  },
  {
    key: 'q7',
    number: 7,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณสมาธิไม่ดีเวลาทำอะไร เช่น ดูโทรทัศน์ ฟังวิทยุ หรือทำงานที่ต้องใช้ความตั้งใจ',
    shortTitle: 'สมาธิไม่ดี',
  },
  {
    key: 'q8',
    number: 8,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณพูดช้า ทำอะไรช้าจนคนอื่นสังเกตเห็นได้ หรือกระสับกระส่าย ไม่สามารถอยู่นิ่งได้เหมือนที่เคยเป็น',
    shortTitle: 'เชื่องช้า/กระสับกระส่าย',
  },
  {
    key: 'q9',
    number: 9,
    text: 'ในช่วง 2 สัปดาห์ที่ผ่านมา คุณคิดทำร้ายตนเอง หรือคิดว่าถ้าตายไปคงจะดี',
    shortTitle: 'ความคิดทำร้ายตนเอง',
  },
];

export interface ScoreOption {
  value: 0 | 1 | 2 | 3;
  label: string;
  description: string;
}

export const SCORE_OPTIONS: ScoreOption[] = [
  { value: 0, label: 'ไม่มีเลย', description: '0 คะแนน' },
  { value: 1, label: 'เป็นบางวัน', description: '1 คะแนน (1–7 วัน)' },
  { value: 2, label: 'เป็นบ่อย', description: '2 คะแนน (มากกว่า 7 วัน)' },
  { value: 3, label: 'เป็นทุกวัน', description: '3 คะแนน (เกือบทุกวัน)' },
];

export function getSeverityLevel(totalScore: number): SeverityLevel {
  if (totalScore < 7) return 'minimal';
  if (totalScore <= 12) return 'mild';
  if (totalScore <= 18) return 'moderate';
  return 'severe';
}

export function interpret9Q(totalScore: number, q9Score: number): InterpretationResult {
  const level = getSeverityLevel(totalScore);
  const q9Triggered = q9Score > 0;
  const needsHotline1323 = totalScore >= 13 || q9Triggered;

  let hotlineReason: string | null = null;
  if (totalScore >= 13 && q9Triggered) {
    hotlineReason = 'คะแนนรวมอยู่ในระดับปานกลางขึ้นไป (≥ 13 คะแนน) และมีคำตอบในข้อที่ 9 มากกว่า 0';
  } else if (q9Triggered) {
    hotlineReason = 'มีการตอบข้อที่ 9 (ความคิดทำร้ายตนเอง) มากกว่า 0 คะแนน';
  } else if (totalScore >= 13) {
    hotlineReason = 'คะแนนรวมอยู่ในระดับปานกลางขึ้นไป (≥ 13 คะแนน)';
  }

  switch (level) {
    case 'minimal':
      return {
        level,
        resultText: 'ไม่มีอาการของโรคซึมเศร้า หรือมีอาการน้อยมาก',
        shortLabel: 'ปกติ / น้อยมาก',
        emoji: '😊',
        badgeColorClass: 'text-emerald-700',
        surfaceClass: 'bg-emerald-50 border-emerald-200',
        accentHex: '#16A34A',
        summary: 'สุขภาพใจของคุณอยู่ในเกณฑ์ปกติหรือมีความเครียดสะสมเพียงเล็กน้อย',
        recommendations: [
          'รักษากิจวัตรการนอนหลับและการพักผ่อนให้เพียงพออย่างสม่ำเสมอ',
          'ออกกำลังกายเบาๆ หรือทำกิจกรรมผ่อนคลายที่ชื่นชอบอย่างน้อยสัปดาห์ละ 3 วัน',
          'พูดคุยแลกเปลี่ยนความรู้สึกกับครอบครัวหรือเพื่อนสนิทเมื่อรู้สึกเหนื่อยล้า',
          'กลับมาประเมินสุขภาพใจซ้ำได้ทุกๆ 2–4 สัปดาห์เพื่อติดตามสุขภาวะของตนเอง',
        ],
        needsHotline1323,
        hotlineReason,
      };
    case 'mild':
      return {
        level,
        resultText: 'มีอาการของโรคซึมเศร้า ระดับน้อย',
        shortLabel: 'ระดับน้อย',
        emoji: '🙂',
        badgeColorClass: 'text-amber-700',
        surfaceClass: 'bg-amber-50 border-amber-200',
        accentHex: '#D97706',
        summary: 'คุณเริ่มมีภาวะอารมณ์เศร้าหรือความเหนื่อยล้าทางใจในระดับเริ่มต้น ควรใส่ใจดูแลตนเองเพิ่มขึ้น',
        recommendations: [
          'จัดสมดุลเวลาการทำงาน การเรียน และการพักผ่อน ลดภาระงานที่ไม่จำเป็นชั่วคราว',
          'ฝึกการหายใจลึกๆ หรือทำสมาธิเพื่อช่วยผ่อนคลายความตึงเครียดของสมอง',
          'ระบายความรู้สึกกับคนที่ไว้วางใจ อย่าเก็บความเครียดไว้เพียงลำพัง',
          'ทำแบบประเมิน 9Q ซ้ำอีกครั้งในอีก 2 สัปดาห์เพื่อดูแนวโน้มของอาการ',
        ],
        needsHotline1323,
        hotlineReason,
      };
    case 'moderate':
      return {
        level,
        resultText: 'มีอาการของโรคซึมเศร้า ระดับปานกลาง',
        shortLabel: 'ระดับปานกลาง',
        emoji: '😟',
        badgeColorClass: 'text-orange-700',
        surfaceClass: 'bg-orange-50 border-orange-200',
        accentHex: '#EA580C',
        summary: 'อาการซึมเศร้าอาจเริ่มส่งผลต่อการนอนหลับ สมาธิ หรือการใช้ชีวิตประจำวัน ควรได้รับคำแนะนำจากผู้เชี่ยวชาญ',
        recommendations: [
          'แนะนำให้พูดคุยปรึกษาแพทย์ พยาบาลวิชาชีพ หรือนักจิตวิทยาในสถานพยาบาลใกล้บ้าน',
          'โทรปรึกษาสายด่วนสุขภาพจิต 1323 ได้ฟรีตลอด 24 ชั่วโมง เพื่อรับคำแนะนำเบื้องต้น',
          'หลีกเลี่ยงการอยู่คนเดียวเป็นเวลานาน และแจ้งคนใกล้ชิดให้ช่วยดูแลและรับฟัง',
          'งดเครื่องดื่มแอลกอฮอล์หรือสารกระตุ้นที่รบกวนการนอนหลับและอารมณ์',
        ],
        needsHotline1323,
        hotlineReason,
      };
    case 'severe':
      return {
        level,
        resultText: 'มีอาการของโรคซึมเศร้า ระดับรุนแรง',
        shortLabel: 'ระดับรุนแรง',
        emoji: '😢',
        badgeColorClass: 'text-red-700',
        surfaceClass: 'bg-red-50 border-red-200',
        accentHex: '#DC2626',
        summary: 'คะแนนอยู่ในระดับที่ควรได้รับการดูแลและประเมินจากแพทย์ผู้เชี่ยวชาญโดยเร็วที่สุด',
        recommendations: [
          'โปรดติดต่อจิตแพทย์หรือเข้ารับบริการที่คลินิกสุขภาพจิต/โรงพยาบาลใกล้บ้านโดยเร็ว',
          'โทรสายด่วนสุขภาพจิต 1323 (ตลอด 24 ชม.) หรือสายด่วนฉุกเฉิน 1669 หากรู้สึกไม่ปลอดภัย',
          'ขอความช่วยเหลือจากคนในครอบครัว เพื่อนสนิท หรืออาจารย์ที่ปรึกษาให้อยู่เคียงข้าง',
          'โรคซึมเศร้าสามารถรักษาให้ดีขึ้นได้ด้วยการดูแลที่เหมาะสมจากทีมแพทย์',
        ],
        needsHotline1323,
        hotlineReason,
      };
  }
}
