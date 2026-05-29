export const discountOptions = [
  { value: 'none', label: 'No Discount', rate: 0 },
  { value: 'senior', label: 'Senior Citizen', rate: 0.2 },
  { value: 'pwd', label: 'PWD', rate: 0.1 },
  { value: 'member', label: 'Loyalty Member', rate: 0.05 }
];

export const mockUsers = [
  {
    id: 'user-admin-001',
    name: 'Dr. Amelia Cruz',
    email: 'admin@pharmasys.com',
    password: 'Admin123!',
    role: 'admin'
  },
  {
    id: 'user-staff-001',
    name: 'Marco Reyes',
    email: 'staff@pharmasys.com',
    password: 'Staff123!',
    role: 'staff'
  }
];

export const mockInventory = [
  {
    id: 'prod-001',
    barcode: '4800012345001',
    name: 'Paracetamol 500mg',
    category: 'Analgesic',
    price: 8.5,
    stock: 120,
    expirationDate: '2027-01-18'
  },
  {
    id: 'prod-002',
    barcode: '4800012345002',
    name: 'Amoxicillin 500mg',
    category: 'Antibiotic',
    price: 24,
    stock: 42,
    expirationDate: '2026-11-04'
  },
  {
    id: 'prod-003',
    barcode: '4800012345003',
    name: 'Cetirizine 10mg',
    category: 'Antihistamine',
    price: 13.75,
    stock: 67,
    expirationDate: '2027-03-12'
  },
  {
    id: 'prod-004',
    barcode: '4800012345004',
    name: 'Vitamin C 500mg',
    category: 'Supplement',
    price: 6.25,
    stock: 14,
    expirationDate: '2026-09-25'
  },
  {
    id: 'prod-005',
    barcode: '4800012345005',
    name: 'Losartan 50mg',
    category: 'Maintenance',
    price: 18.5,
    stock: 8,
    expirationDate: '2027-05-20'
  },
  {
    id: 'prod-006',
    barcode: '4800012345006',
    name: 'Omeprazole 20mg',
    category: 'Gastro',
    price: 21.25,
    stock: 35,
    expirationDate: '2026-12-10'
  }
];
