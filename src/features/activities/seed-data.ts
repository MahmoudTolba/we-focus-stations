export type SeedQuestion = {
  type: 'mcq' | 'true_false';
  body: string;
  options: string[];
  correct_answer: string;
  feedback: string;
  points: number;
};

// SRS example content (section "مثال للمحتوى الأول عند التسليم"): five digital
// questions about particle shape, spacing, and movement. Points total 10.
export const particleQuestions: SeedQuestion[] = [
  { type: 'true_false', body: 'تكون جسيمات المادة الصلبة متقاربة وتهتز في مواضعها.', options: ['true', 'false'], correct_answer: 'true', feedback: 'الجسيمات متقاربة وتهتز حول مواضع ثابتة.', points: 2 },
  { type: 'mcq', body: 'أي وصف يناسب جسيمات السائل؟', options: ['متقاربة وتتحرك بجوار بعضها', 'متباعدة جدا ولا تتحرك', 'ثابتة تماما'], correct_answer: 'متقاربة وتتحرك بجوار بعضها', feedback: 'جسيمات السائل متقاربة ويمكنها الانزلاق.', points: 2 },
  { type: 'true_false', body: 'تتحرك جسيمات الغاز بحرية وتكون متباعدة.', options: ['true', 'false'], correct_answer: 'true', feedback: 'جسيمات الغاز متباعدة وتتحرك بحرية.', points: 2 },
  { type: 'mcq', body: 'أي حالة من حالات المادة لها شكل ثابت؟', options: ['الصلبة', 'السائلة', 'الغازية'], correct_answer: 'الصلبة', feedback: 'تحتفظ المادة الصلبة بشكلها.', points: 2 },
  { type: 'mcq', body: 'ماذا يحدث عادة لحركة الجسيمات عند تسخين المادة؟', options: ['تزداد سرعتها', 'تتوقف', 'تختفي'], correct_answer: 'تزداد سرعتها', feedback: 'تكتسب الجسيمات طاقة وتتحرك بسرعة أكبر.', points: 2 },
];
