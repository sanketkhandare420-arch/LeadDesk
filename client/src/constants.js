export const BUDGETS = [
  { value: 'under-50k', label: 'Under ₹50,000' },
  { value: '50k-2l', label: '₹50,000 – ₹2 lakh' },
  { value: '2l-10l', label: '₹2 – ₹10 lakh' },
  { value: 'above-10l', label: 'Above ₹10 lakh' },
];

export const STATUSES = ['new', 'contacted', 'qualified', 'lost'];

export const budgetLabel = (value) => BUDGETS.find((b) => b.value === value)?.label ?? value;
