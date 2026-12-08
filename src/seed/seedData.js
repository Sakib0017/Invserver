const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Wing = require('../models/Wing');
const Room = require('../models/Room');
const User = require('../models/User');
const Asset = require('../models/Asset');
const Requisition = require('../models/Requisition');
const Counter = require('../models/Counter');
const { dueDateFor } = require('../utils/sla');

const YEAR = new Date().getFullYear();

function daysAgo(days, hour = 9) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 20, 0, 0);
  return date;
}

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(18, 0, 0, 0);
  return date;
}

function hoursAfter(date, hours) {
  return new Date(new Date(date).getTime() + hours * 3600000);
}

const WING_SEED = [
  {
    name: 'Administration Wing',
    code: 'ADM',
    floor: '1st Floor',
    head: 'Md. Shahidul Islam',
    color: '#4f46e5',
    order: 1,
    description: 'Central administration, reception and management offices.',
  },
  {
    name: 'Finance Wing',
    code: 'FIN',
    floor: '2nd Floor',
    head: 'Ayesha Siddika',
    color: '#0ea5e9',
    order: 2,
    description: 'Accounts, payroll, budgeting and audit operations.',
  },
  {
    name: 'Human Resources Wing',
    code: 'HR',
    floor: '2nd Floor',
    head: 'Tanvir Ahmed',
    color: '#8b5cf6',
    order: 3,
    description: 'Recruitment, personnel records and staff welfare.',
  },
  {
    name: 'ICT Wing',
    code: 'ICT',
    floor: '3rd Floor',
    head: 'Nasir Uddin',
    color: '#10b981',
    order: 4,
    description: 'Network operations, server room and ICT support lab.',
  },
  {
    name: 'Procurement Wing',
    code: 'PRC',
    floor: '1st Floor',
    head: 'Kamrul Hasan',
    color: '#f59e0b',
    order: 5,
    description: 'Purchasing, tender processing and vendor management.',
  },
  {
    name: 'Operations Wing',
    code: 'OPS',
    floor: 'Ground Floor',
    head: 'Shafiq Rahman',
    color: '#ef4444',
    order: 6,
    description: 'Field operations, logistics and service coordination.',
  },
  {
    name: 'Legal Wing',
    code: 'LGL',
    floor: '4th Floor',
    head: 'Farzana Yasmin',
    color: '#64748b',
    order: 7,
    description: 'Legal advisory, compliance and contract review.',
  },
];

const ROOM_SEED = {
  ADM: [
    ['ADM-101', 'office', 6],
    ['ADM-102', 'office', 4],
    ['ADM-103', 'meeting_room', 12],
  ],
  FIN: [
    ['FIN-201', 'office', 8],
    ['FIN-202', 'office', 5],
    ['FIN-203', 'office', 3],
  ],
  HR: [
    ['HR-201', 'office', 4],
    ['HR-202', 'office', 6],
    ['HR-203', 'office', 4],
  ],
  ICT: [
    ['ICT-301', 'office', 5],
    ['ICT-302', 'server_room', 2],
    ['ICT-303', 'lab', 10],
  ],
  PRC: [
    ['PRC-101', 'office', 4],
    ['PRC-102', 'office', 6],
    ['PRC-103', 'meeting_room', 10],
  ],
  OPS: [
    ['OPS-001', 'office', 8],
    ['OPS-002', 'office', 5],
    ['OPS-003', 'storage', 3],
  ],
  LGL: [
    ['LGL-401', 'office', 4],
    ['LGL-402', 'office', 3],
  ],
};

const USER_SEED = [
  {
    name: 'Nasir Uddin',
    email: 'admin@ictinv.com',
    password: 'Admin@123',
    role: 'admin',
    employeeId: 'EMP-001',
    designation: 'Head of ICT',
    phone: '+880 1711 000101',
    wing: 'ICT',
    room: 'ICT-301',
    avatarColor: '#4f46e5',
  },
  {
    name: 'Rakib Hasan',
    email: 'tech@ictinv.com',
    password: 'Tech@123',
    role: 'technician',
    employeeId: 'EMP-002',
    designation: 'Senior ICT Technician',
    phone: '+880 1711 000102',
    wing: 'ICT',
    room: 'ICT-303',
    avatarColor: '#0ea5e9',
  },
  {
    name: 'Farhana Akter',
    email: 'farhana.tech@ictinv.com',
    password: 'Tech@123',
    role: 'technician',
    employeeId: 'EMP-003',
    designation: 'Network Technician',
    phone: '+880 1711 000103',
    wing: 'ICT',
    room: 'ICT-303',
    avatarColor: '#8b5cf6',
  },
  {
    name: 'Imran Kabir',
    email: 'imran.tech@ictinv.com',
    password: 'Tech@123',
    role: 'technician',
    employeeId: 'EMP-004',
    designation: 'Hardware Technician',
    phone: '+880 1711 000104',
    wing: 'ICT',
    room: 'ICT-303',
    avatarColor: '#f59e0b',
  },
  {
    name: 'Sadia Rahman',
    email: 'employee@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-005',
    designation: 'Accounts Officer',
    phone: '+880 1711 000105',
    wing: 'FIN',
    room: 'FIN-201',
    avatarColor: '#10b981',
  },
  {
    name: 'Md. Arif Hossain',
    email: 'arif@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-006',
    designation: 'Administrative Officer',
    phone: '+880 1711 000106',
    wing: 'ADM',
    room: 'ADM-101',
    avatarColor: '#ef4444',
  },
  {
    name: 'Nusrat Jahan',
    email: 'nusrat@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-007',
    designation: 'HR Officer',
    phone: '+880 1711 000107',
    wing: 'HR',
    room: 'HR-202',
    avatarColor: '#ec4899',
  },
  {
    name: 'Tanjim Chowdhury',
    email: 'tanjim@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-008',
    designation: 'Procurement Officer',
    phone: '+880 1711 000108',
    wing: 'PRC',
    room: 'PRC-102',
    avatarColor: '#14b8a6',
  },
  {
    name: 'Rezaul Karim',
    email: 'rezaul@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-009',
    designation: 'Operations Supervisor',
    phone: '+880 1711 000109',
    wing: 'OPS',
    room: 'OPS-001',
    avatarColor: '#f97316',
  },
  {
    name: 'Farzana Yasmin',
    email: 'farzana@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-010',
    designation: 'Legal Advisor',
    phone: '+880 1711 000110',
    wing: 'LGL',
    room: 'LGL-401',
    avatarColor: '#64748b',
  },
  {
    name: 'Mehedi Hasan',
    email: 'mehedi@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-011',
    designation: 'Finance Officer',
    phone: '+880 1711 000111',
    wing: 'FIN',
    room: 'FIN-202',
    avatarColor: '#3b82f6',
  },
  {
    name: 'Jannatul Ferdous',
    email: 'jannatul@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-012',
    designation: 'HR Executive',
    phone: '+880 1711 000112',
    wing: 'HR',
    room: 'HR-203',
    avatarColor: '#d946ef',
  },
  {
    name: 'Shafiq Rahman',
    email: 'shafiq@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-013',
    designation: 'Operations Manager',
    phone: '+880 1711 000113',
    wing: 'OPS',
    room: 'OPS-002',
    avatarColor: '#dc2626',
  },
  {
    name: 'Ayesha Siddika',
    email: 'ayesha@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-014',
    designation: 'Finance Manager',
    phone: '+880 1711 000114',
    wing: 'FIN',
    room: 'FIN-203',
    avatarColor: '#06b6d4',
  },
  {
    name: 'Tanvir Ahmed',
    email: 'tanvir@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-015',
    designation: 'HR Manager',
    phone: '+880 1711 000115',
    wing: 'HR',
    room: 'HR-201',
    avatarColor: '#a855f7',
  },
  {
    name: 'Kamrul Hasan',
    email: 'kamrul@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-016',
    designation: 'Procurement Manager',
    phone: '+880 1711 000116',
    wing: 'PRC',
    room: 'PRC-101',
    avatarColor: '#eab308',
  },
  {
    name: 'Md. Shahidul Islam',
    email: 'shahidul@ictinv.com',
    password: 'Emp@123',
    role: 'employee',
    employeeId: 'EMP-017',
    designation: 'Administration Manager',
    phone: '+880 1711 000117',
    wing: 'ADM',
    room: 'ADM-102',
    avatarColor: '#22c55e',
  },
];

const ASSET_SEED = [
  // Administration
  { key: 'adm-desktop-1', wing: 'ADM', room: 'ADM-101', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'arif@ictinv.com', specs: 'Intel Core i5-13500, 16GB RAM, 512GB SSD', price: 72000, purchaseDate: daysAgo(420), warrantyExpiry: daysFromNow(310) },
  { key: 'adm-desktop-2', wing: 'ADM', room: 'ADM-102', name: 'HP EliteDesk 800 G9 Desktop', category: 'desktop', brand: 'HP', model: 'EliteDesk 800 G9', assignedTo: 'shahidul@ictinv.com', specs: 'Intel Core i7-12700, 16GB RAM, 1TB SSD', price: 95000, purchaseDate: daysAgo(500), warrantyExpiry: daysFromNow(220) },
  { key: 'adm-printer', wing: 'ADM', room: 'ADM-101', name: 'HP LaserJet Pro M404dn Printer', category: 'printer', brand: 'HP', model: 'LaserJet Pro M404dn', specs: 'Mono laser, duplex, network enabled', price: 42000, purchaseDate: daysAgo(600), warrantyExpiry: daysFromNow(45) },
  { key: 'adm-scanner', wing: 'ADM', room: 'ADM-101', name: 'Canon CanoScan LiDE 300 Scanner', category: 'scanner', brand: 'Canon', model: 'CanoScan LiDE 300', specs: 'Flatbed colour scanner, 2400 dpi', price: 18500, purchaseDate: daysAgo(700), warrantyExpiry: daysFromNow(120) },
  { key: 'adm-projector', wing: 'ADM', room: 'ADM-103', name: 'Epson EB-X06 Projector', category: 'projector', brand: 'Epson', model: 'EB-X06', specs: '3600 lumens, XGA, HDMI', price: 68000, purchaseDate: daysAgo(350), warrantyExpiry: daysFromNow(380) },
  { key: 'adm-ups', wing: 'ADM', room: 'ADM-101', name: 'APC Back-UPS 1100VA', category: 'ups', brand: 'APC', model: 'BX1100C', specs: '1100VA / 660W line interactive', price: 16500, purchaseDate: daysAgo(300), warrantyExpiry: daysFromNow(60) },
  { key: 'adm-monitor-stock', wing: 'ADM', room: 'ADM-103', name: 'Dell P2422H 24" Monitor', category: 'monitor', brand: 'Dell', model: 'P2422H', status: 'in_stock', specs: '24 inch IPS, 1920x1080, HDMI/DP', price: 24500, purchaseDate: daysAgo(180), warrantyExpiry: daysFromNow(540) },

  // Finance
  { key: 'fin-desktop-1', wing: 'FIN', room: 'FIN-201', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'employee@ictinv.com', specs: 'Intel Core i5-13500, 16GB RAM, 512GB SSD', price: 72000, purchaseDate: daysAgo(400), warrantyExpiry: daysFromNow(330) },
  { key: 'fin-desktop-2', wing: 'FIN', room: 'FIN-202', name: 'HP EliteDesk 800 G9 Desktop', category: 'desktop', brand: 'HP', model: 'EliteDesk 800 G9', assignedTo: 'mehedi@ictinv.com', specs: 'Intel Core i5-12500, 16GB RAM, 512GB SSD', price: 88000, purchaseDate: daysAgo(560), warrantyExpiry: daysFromNow(160) },
  { key: 'fin-laptop-1', wing: 'FIN', room: 'FIN-203', name: 'HP ProBook 450 G10 Laptop', category: 'laptop', brand: 'HP', model: 'ProBook 450 G10', assignedTo: 'ayesha@ictinv.com', specs: 'Intel Core i7-1355U, 16GB RAM, 512GB SSD', price: 112000, purchaseDate: daysAgo(250), warrantyExpiry: daysFromNow(480) },
  { key: 'fin-printer', wing: 'FIN', room: 'FIN-201', name: 'Canon imageCLASS LBP226dw Printer', category: 'printer', brand: 'Canon', model: 'imageCLASS LBP226dw', specs: 'Mono laser, duplex, Wi-Fi', price: 46500, purchaseDate: daysAgo(520), warrantyExpiry: daysFromNow(180) },
  { key: 'fin-scanner', wing: 'FIN', room: 'FIN-201', name: 'Fujitsu ScanSnap iX1400 Scanner', category: 'scanner', brand: 'Fujitsu', model: 'ScanSnap iX1400', specs: 'Document scanner, 40 ppm, USB', price: 52000, purchaseDate: daysAgo(330), warrantyExpiry: daysFromNow(390) },
  { key: 'fin-ups', wing: 'FIN', room: 'FIN-202', name: 'APC Back-UPS 1100VA', category: 'ups', brand: 'APC', model: 'BX1100C', specs: '1100VA / 660W', price: 16500, purchaseDate: daysAgo(410), warrantyExpiry: daysFromNow(90) },
  { key: 'fin-monitor', wing: 'FIN', room: 'FIN-203', name: 'LG 24MK600M 24" Monitor', category: 'monitor', brand: 'LG', model: '24MK600M', assignedTo: 'ayesha@ictinv.com', specs: '24 inch IPS, 75Hz, HDMI', price: 19500, purchaseDate: daysAgo(260), warrantyExpiry: daysFromNow(470) },

  // HR
  { key: 'hr-desktop-1', wing: 'HR', room: 'HR-202', name: 'Lenovo ThinkCentre M70q Desktop', category: 'desktop', brand: 'Lenovo', model: 'ThinkCentre M70q', assignedTo: 'nusrat@ictinv.com', specs: 'Intel Core i5-12400T, 16GB RAM, 512GB SSD', price: 76000, purchaseDate: daysAgo(380), warrantyExpiry: daysFromNow(350) },
  { key: 'hr-desktop-2', wing: 'HR', room: 'HR-203', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'jannatul@ictinv.com', specs: 'Intel Core i5-13500, 8GB RAM, 256GB SSD', price: 64000, purchaseDate: daysAgo(610), warrantyExpiry: daysFromNow(80) },
  { key: 'hr-laptop-1', wing: 'HR', room: 'HR-201', name: 'Dell Latitude 5440 Laptop', category: 'laptop', brand: 'Dell', model: 'Latitude 5440', assignedTo: 'tanvir@ictinv.com', specs: 'Intel Core i5-1345U, 16GB RAM, 512GB SSD', price: 118000, purchaseDate: daysAgo(200), warrantyExpiry: daysFromNow(530) },
  { key: 'hr-printer', wing: 'HR', room: 'HR-202', name: 'Brother HL-L2360DW Printer', category: 'printer', brand: 'Brother', model: 'HL-L2360DW', specs: 'Mono laser, duplex, Wi-Fi', price: 28500, purchaseDate: daysAgo(760), warrantyExpiry: daysFromNow(30) },
  { key: 'hr-scanner', wing: 'HR', room: 'HR-202', name: 'Epson Perfection V39 Scanner', category: 'scanner', brand: 'Epson', model: 'Perfection V39', specs: 'Flatbed, 4800 dpi, USB', price: 21000, purchaseDate: daysAgo(420), warrantyExpiry: daysFromNow(300) },
  { key: 'hr-photocopier', wing: 'HR', room: 'HR-203', name: 'Sharp AR-6020 Photocopier', category: 'photocopier', brand: 'Sharp', model: 'AR-6020', specs: 'A3 mono copier, 20 ppm, duplex', price: 185000, purchaseDate: daysAgo(900), warrantyExpiry: daysFromNow(50) },

  // ICT
  { key: 'ict-server', wing: 'ICT', room: 'ICT-302', name: 'Dell PowerEdge T150 Server', category: 'server', brand: 'Dell', model: 'PowerEdge T150', specs: 'Xeon E-2314, 32GB ECC RAM, 2x2TB HDD', price: 285000, purchaseDate: daysAgo(300), warrantyExpiry: daysFromNow(430) },
  { key: 'ict-switch', wing: 'ICT', room: 'ICT-302', name: 'TP-Link TL-SG1024D 24-Port Switch', category: 'switch', brand: 'TP-Link', model: 'TL-SG1024D', specs: '24-port gigabit unmanaged switch', price: 15500, purchaseDate: daysAgo(500), warrantyExpiry: daysFromNow(200) },
  { key: 'ict-router', wing: 'ICT', room: 'ICT-302', name: 'MikroTik hAP ac2 Router', category: 'router', brand: 'MikroTik', model: 'hAP ac2', specs: 'Dual-band gigabit router, 5 ports', price: 12500, purchaseDate: daysAgo(450), warrantyExpiry: daysFromNow(250) },
  { key: 'ict-desktop-1', wing: 'ICT', room: 'ICT-303', name: 'HP EliteDesk 800 G9 Desktop', category: 'desktop', brand: 'HP', model: 'EliteDesk 800 G9', assignedTo: 'tech@ictinv.com', specs: 'Intel Core i7-12700, 32GB RAM, 1TB SSD', price: 125000, purchaseDate: daysAgo(240), warrantyExpiry: daysFromNow(480) },
  { key: 'ict-desktop-2', wing: 'ICT', room: 'ICT-303', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'farhana.tech@ictinv.com', specs: 'Intel Core i5-13500, 16GB RAM, 512GB SSD', price: 74000, purchaseDate: daysAgo(230), warrantyExpiry: daysFromNow(490) },
  { key: 'ict-laptop-1', wing: 'ICT', room: 'ICT-303', name: 'Lenovo ThinkPad E14 Laptop', category: 'laptop', brand: 'Lenovo', model: 'ThinkPad E14 Gen 5', assignedTo: 'imran.tech@ictinv.com', specs: 'Ryzen 5 7530U, 16GB RAM, 512GB SSD', price: 98000, purchaseDate: daysAgo(190), warrantyExpiry: daysFromNow(540) },
  { key: 'ict-laptop-2', wing: 'ICT', room: 'ICT-301', name: 'Apple MacBook Air M2', category: 'laptop', brand: 'Apple', model: 'MacBook Air M2', assignedTo: 'admin@ictinv.com', specs: 'Apple M2, 16GB RAM, 512GB SSD', price: 165000, purchaseDate: daysAgo(150), warrantyExpiry: daysFromNow(580) },
  { key: 'ict-printer', wing: 'ICT', room: 'ICT-303', name: 'HP LaserJet Pro M404dn Printer', category: 'printer', brand: 'HP', model: 'LaserJet Pro M404dn', specs: 'Mono laser, duplex, network enabled', price: 42000, purchaseDate: daysAgo(480), warrantyExpiry: daysFromNow(150) },
  { key: 'ict-scanner', wing: 'ICT', room: 'ICT-303', name: 'Canon CanoScan LiDE 300 Scanner', category: 'scanner', brand: 'Canon', model: 'CanoScan LiDE 300', specs: 'Flatbed colour scanner, 2400 dpi', price: 18500, purchaseDate: daysAgo(390), warrantyExpiry: daysFromNow(340) },
  { key: 'ict-ups', wing: 'ICT', room: 'ICT-302', name: 'APC Smart-UPS 1500VA', category: 'ups', brand: 'APC', model: 'SMT1500I', specs: '1500VA / 1000W rack/tower UPS', price: 58000, purchaseDate: daysAgo(320), warrantyExpiry: daysFromNow(410) },
  { key: 'ict-projector', wing: 'ICT', room: 'ICT-303', name: 'BenQ MX560 Projector', category: 'projector', brand: 'BenQ', model: 'MX560', specs: '4000 lumens, XGA, HDMI', price: 72000, purchaseDate: daysAgo(280), warrantyExpiry: daysFromNow(450) },
  { key: 'ict-monitor', wing: 'ICT', room: 'ICT-301', name: 'LG 24MK600M 24" Monitor', category: 'monitor', brand: 'LG', model: '24MK600M', assignedTo: 'admin@ictinv.com', specs: '24 inch IPS, 75Hz, HDMI', price: 19500, purchaseDate: daysAgo(260), warrantyExpiry: daysFromNow(470) },
  { key: 'ict-repair-desktop', wing: 'ICT', room: 'ICT-303', name: 'Dell OptiPlex 3070 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 3070', status: 'under_repair', condition: 'fair', specs: 'Intel Core i3-9100, 8GB RAM, 256GB SSD', price: 45000, purchaseDate: daysAgo(1100), warrantyExpiry: daysAgo(120) },
  { key: 'ict-repair-printer', wing: 'ICT', room: 'ICT-303', name: 'Brother HL-L2360DW Printer', category: 'printer', brand: 'Brother', model: 'HL-L2360DW', status: 'under_repair', condition: 'fair', specs: 'Mono laser, duplex, Wi-Fi', price: 28500, purchaseDate: daysAgo(950), warrantyExpiry: daysAgo(60) },
  { key: 'ict-stock-scanner', wing: 'ICT', room: 'ICT-303', name: 'Epson Perfection V39 Scanner', category: 'scanner', brand: 'Epson', model: 'Perfection V39', status: 'in_stock', condition: 'excellent', specs: 'Flatbed, 4800 dpi, USB', price: 21000, purchaseDate: daysAgo(80), warrantyExpiry: daysFromNow(640) },
  { key: 'ict-stock-laptop', wing: 'ICT', room: 'ICT-303', name: 'HP ProBook 450 G10 Laptop', category: 'laptop', brand: 'HP', model: 'ProBook 450 G10', status: 'in_stock', condition: 'excellent', specs: 'Intel Core i5-1335U, 16GB RAM, 512GB SSD', price: 98000, purchaseDate: daysAgo(70), warrantyExpiry: daysFromNow(650) },

  // Procurement
  { key: 'prc-desktop-1', wing: 'PRC', room: 'PRC-102', name: 'Asus ExpertCenter D500 Desktop', category: 'desktop', brand: 'Asus', model: 'ExpertCenter D500', assignedTo: 'tanjim@ictinv.com', specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD', price: 68000, purchaseDate: daysAgo(340), warrantyExpiry: daysFromNow(390) },
  { key: 'prc-desktop-2', wing: 'PRC', room: 'PRC-101', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'kamrul@ictinv.com', specs: 'Intel Core i5-13500, 16GB RAM, 512GB SSD', price: 72000, purchaseDate: daysAgo(360), warrantyExpiry: daysFromNow(370) },
  { key: 'prc-laptop-stock', wing: 'PRC', room: 'PRC-103', name: 'HP ProBook 450 G10 Laptop', category: 'laptop', brand: 'HP', model: 'ProBook 450 G10', status: 'in_stock', condition: 'excellent', specs: 'Intel Core i5-1335U, 16GB RAM, 512GB SSD', price: 98000, purchaseDate: daysAgo(60), warrantyExpiry: daysFromNow(660) },
  { key: 'prc-printer', wing: 'PRC', room: 'PRC-102', name: 'Epson EcoTank L3250 Printer', category: 'printer', brand: 'Epson', model: 'EcoTank L3250', specs: 'Colour inkjet, Wi-Fi, all-in-one', price: 27500, purchaseDate: daysAgo(430), warrantyExpiry: daysFromNow(290) },
  { key: 'prc-scanner', wing: 'PRC', room: 'PRC-102', name: 'Canon CanoScan LiDE 300 Scanner', category: 'scanner', brand: 'Canon', model: 'CanoScan LiDE 300', specs: 'Flatbed colour scanner, 2400 dpi', price: 18500, purchaseDate: daysAgo(470), warrantyExpiry: daysFromNow(260) },
  { key: 'prc-projector', wing: 'PRC', room: 'PRC-103', name: 'Epson EB-X06 Projector', category: 'projector', brand: 'Epson', model: 'EB-X06', specs: '3600 lumens, XGA, HDMI', price: 68000, purchaseDate: daysAgo(320), warrantyExpiry: daysFromNow(410) },
  { key: 'prc-ups', wing: 'PRC', room: 'PRC-101', name: 'Walton UPS 1200VA', category: 'ups', brand: 'Walton', model: 'WUPS-1200', specs: '1200VA offline UPS', price: 9800, purchaseDate: daysAgo(500), warrantyExpiry: daysFromNow(200) },
  { key: 'prc-retired-desktop', wing: 'PRC', room: 'PRC-103', name: 'HP Compaq Pro 6300 Desktop', category: 'desktop', brand: 'HP', model: 'Compaq Pro 6300', status: 'retired', condition: 'poor', specs: 'Intel Core i3-3220, 4GB RAM, 500GB HDD', price: 32000, purchaseDate: daysAgo(1900), warrantyExpiry: daysAgo(900) },

  // Operations
  { key: 'ops-desktop-1', wing: 'OPS', room: 'OPS-001', name: 'Dell OptiPlex 7010 Desktop', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7010', assignedTo: 'rezaul@ictinv.com', specs: 'Intel Core i5-13500, 16GB RAM, 512GB SSD', price: 72000, purchaseDate: daysAgo(370), warrantyExpiry: daysFromNow(360) },
  { key: 'ops-desktop-2', wing: 'OPS', room: 'OPS-002', name: 'HP EliteDesk 800 G9 Desktop', category: 'desktop', brand: 'HP', model: 'EliteDesk 800 G9', assignedTo: 'shafiq@ictinv.com', specs: 'Intel Core i5-12500, 16GB RAM, 512GB SSD', price: 88000, purchaseDate: daysAgo(540), warrantyExpiry: daysFromNow(180) },
  { key: 'ops-laptop-stock', wing: 'OPS', room: 'OPS-003', name: 'Dell Latitude 5440 Laptop', category: 'laptop', brand: 'Dell', model: 'Latitude 5440', status: 'in_stock', condition: 'good', specs: 'Intel Core i5-1345U, 16GB RAM, 512GB SSD', price: 118000, purchaseDate: daysAgo(90), warrantyExpiry: daysFromNow(630) },
  { key: 'ops-printer', wing: 'OPS', room: 'OPS-001', name: 'HP LaserJet Pro M404dn Printer', category: 'printer', brand: 'HP', model: 'LaserJet Pro M404dn', specs: 'Mono laser, duplex, network enabled', price: 42000, purchaseDate: daysAgo(560), warrantyExpiry: daysFromNow(170) },
  { key: 'ops-router', wing: 'OPS', room: 'OPS-002', name: 'TP-Link Archer C6 Router', category: 'router', brand: 'TP-Link', model: 'Archer C6', specs: 'Dual-band AC1200 router', price: 6500, purchaseDate: daysAgo(620), warrantyExpiry: daysFromNow(110) },
  { key: 'ops-ups', wing: 'OPS', room: 'OPS-001', name: 'APC Back-UPS 1100VA', category: 'ups', brand: 'APC', model: 'BX1100C', specs: '1100VA / 660W', price: 16500, purchaseDate: daysAgo(440), warrantyExpiry: daysFromNow(280) },
  { key: 'ops-monitor', wing: 'OPS', room: 'OPS-002', name: 'HP M24f 24" Monitor', category: 'monitor', brand: 'HP', model: 'M24f', assignedTo: 'shafiq@ictinv.com', specs: '24 inch IPS, 75Hz, HDMI', price: 17500, purchaseDate: daysAgo(300), warrantyExpiry: daysFromNow(430) },

  // Legal
  { key: 'lgl-desktop-1', wing: 'LGL', room: 'LGL-401', name: 'Lenovo ThinkCentre M70q Desktop', category: 'desktop', brand: 'Lenovo', model: 'ThinkCentre M70q', assignedTo: 'farzana@ictinv.com', specs: 'Intel Core i5-12400T, 16GB RAM, 512GB SSD', price: 76000, purchaseDate: daysAgo(390), warrantyExpiry: daysFromNow(340) },
  { key: 'lgl-laptop-1', wing: 'LGL', room: 'LGL-401', name: 'HP ProBook 450 G10 Laptop', category: 'laptop', brand: 'HP', model: 'ProBook 450 G10', assignedTo: 'farzana@ictinv.com', specs: 'Intel Core i7-1355U, 16GB RAM, 512GB SSD', price: 112000, purchaseDate: daysAgo(210), warrantyExpiry: daysFromNow(520) },
  { key: 'lgl-printer', wing: 'LGL', room: 'LGL-401', name: 'Canon imageCLASS LBP226dw Printer', category: 'printer', brand: 'Canon', model: 'imageCLASS LBP226dw', specs: 'Mono laser, duplex, Wi-Fi', price: 46500, purchaseDate: daysAgo(540), warrantyExpiry: daysFromNow(150) },
  { key: 'lgl-scanner', wing: 'LGL', room: 'LGL-401', name: 'Epson Perfection V39 Scanner', category: 'scanner', brand: 'Epson', model: 'Perfection V39', specs: 'Flatbed, 4800 dpi, USB', price: 21000, purchaseDate: daysAgo(460), warrantyExpiry: daysFromNow(270) },
  { key: 'lgl-ups', wing: 'LGL', room: 'LGL-401', name: 'APC Back-UPS 1100VA', category: 'ups', brand: 'APC', model: 'BX1100C', specs: '1100VA / 660W', price: 16500, purchaseDate: daysAgo(480), warrantyExpiry: daysFromNow(210) },
];

const RESOLUTIONS = {
  printer_servicing: 'Cleaned the print rollers, removed the paper jam and re-installed the print driver. Test pages are printing normally.',
  cpu_servicing: 'Cleaned dust from the CPU cabinet and fan, replaced thermal paste and verified stable temperature under load.',
  scanner_servicing: 'Re-installed the scanner driver and recalibrated the scanning head. Scanning is working normally now.',
  internet_issue: 'Restarted the network equipment, replaced the faulty patch cable and confirmed stable internet connectivity.',
  network_issue: 'Replaced the faulty switch port and tested the uplink. Network connectivity has been restored.',
  software_issue: 'Re-installed the affected software, cleared the corrupted configuration and verified login.',
  hardware_failure: 'Replaced the faulty hardware component and completed a full boot and stress test.',
  projector_issue: 'Resolved the display connection issue and cleaned the projector lens. Projection is working normally.',
  other: 'Investigated the issue and completed the required corrective action. Please reopen the request if it happens again.',
};

const REQUISITION_SEED = [
  {
    title: 'Printer not printing in Finance office',
    description: 'The shared printer in FIN-201 shows an offline status and no documents are coming out. We have an urgent report to print today.',
    category: 'printer_servicing',
    priority: 'high',
    requester: 'employee@ictinv.com',
    wing: 'FIN',
    room: 'FIN-201',
    assetKey: 'fin-printer',
    status: 'pending',
    daysAgo: 1,
  },
  {
    title: 'Internet connection drops repeatedly in HR',
    description: 'Internet disconnects every few minutes in HR-202. Online meetings keep freezing and HR portal access is interrupted.',
    category: 'internet_issue',
    priority: 'medium',
    requester: 'nusrat@ictinv.com',
    wing: 'HR',
    room: 'HR-202',
    status: 'pending',
    daysAgo: 5,
    comment: { by: 'nusrat@ictinv.com', text: 'This is still happening. Please check the network point when you visit.', afterHours: 20 },
  },
  {
    title: 'Desktop running very slow after login',
    description: 'My desktop takes a very long time to open files and applications. Startup takes almost ten minutes every morning.',
    category: 'cpu_servicing',
    priority: 'medium',
    requester: 'arif@ictinv.com',
    wing: 'ADM',
    room: 'ADM-101',
    assetKey: 'adm-desktop-1',
    status: 'pending',
    daysAgo: 2,
  },
  {
    title: 'Scanner not detected by computer',
    description: 'The scanner in the Operations office is powered on but the computer does not detect it. We need it for scanning delivery challans.',
    category: 'scanner_servicing',
    priority: 'low',
    requester: 'rezaul@ictinv.com',
    wing: 'OPS',
    room: 'OPS-001',
    status: 'assigned',
    technician: 'farhana.tech@ictinv.com',
    daysAgo: 3,
  },
  {
    title: 'Photocopier paper jam in HR',
    description: 'The photocopier is jamming every time we use the duplex mode. There may be torn paper stuck inside the tray.',
    category: 'printer_servicing',
    priority: 'medium',
    requester: 'jannatul@ictinv.com',
    wing: 'HR',
    room: 'HR-203',
    assetKey: 'hr-photocopier',
    status: 'assigned',
    technician: 'tech@ictinv.com',
    daysAgo: 3,
    comment: { by: 'tech@ictinv.com', text: 'I will visit HR-203 after finishing the current job.', afterHours: 6 },
  },
  {
    title: 'No internet access in Legal wing',
    description: 'The entire Legal wing has lost internet access since this morning. We cannot access email or the shared drive.',
    category: 'internet_issue',
    priority: 'critical',
    requester: 'farzana@ictinv.com',
    wing: 'LGL',
    room: 'LGL-401',
    status: 'in_progress',
    technician: 'imran.tech@ictinv.com',
    daysAgo: 4,
    startAfterHours: 1,
    comment: { by: 'imran.tech@ictinv.com', text: 'Checking the floor switch and uplink cable now.', afterHours: 2 },
  },
  {
    title: 'CPU overheating and shutting down',
    description: 'The desktop in FIN-202 shuts down by itself after 15-20 minutes. The cabinet feels very hot and the fan is noisy.',
    category: 'cpu_servicing',
    priority: 'high',
    requester: 'mehedi@ictinv.com',
    wing: 'FIN',
    room: 'FIN-202',
    assetKey: 'fin-desktop-2',
    status: 'in_progress',
    technician: 'tech@ictinv.com',
    daysAgo: 1,
    startAfterHours: 2,
  },
  {
    title: 'Printer toner replacement required',
    description: 'The Administration printer is printing faded pages. We believe the toner cartridge needs to be replaced.',
    category: 'printer_servicing',
    priority: 'medium',
    requester: 'shahidul@ictinv.com',
    wing: 'ADM',
    room: 'ADM-102',
    assetKey: 'adm-printer',
    status: 'resolved',
    technician: 'farhana.tech@ictinv.com',
    daysAgo: 6,
    resolveAfterHours: 20,
    feedback: { rating: 5, comment: 'Quick response and the printer is working perfectly now.' },
  },
  {
    title: 'Wi-Fi very slow in Operations office',
    description: 'Wi-Fi speed is very slow in OPS-002, especially in the afternoon. Large file uploads are failing.',
    category: 'internet_issue',
    priority: 'high',
    requester: 'shafiq@ictinv.com',
    wing: 'OPS',
    room: 'OPS-002',
    assetKey: 'ops-router',
    status: 'resolved',
    technician: 'imran.tech@ictinv.com',
    daysAgo: 8,
    resolveAfterHours: 30,
    feedback: { rating: 4, comment: 'Speed is much better. Thank you.' },
  },
  {
    title: 'Scanner producing blank pages',
    description: 'The Finance scanner is producing blank scanned pages even though the original document has content.',
    category: 'scanner_servicing',
    priority: 'low',
    requester: 'employee@ictinv.com',
    wing: 'FIN',
    room: 'FIN-201',
    assetKey: 'fin-scanner',
    status: 'closed',
    technician: 'tech@ictinv.com',
    daysAgo: 12,
    resolveAfterHours: 26,
    feedback: { rating: 5, comment: 'Excellent service, issue fixed on the same day.' },
  },
  {
    title: 'Payroll software not opening',
    description: 'The payroll application shows a database connection error after the latest update. We need it before salary processing.',
    category: 'software_issue',
    priority: 'medium',
    requester: 'nusrat@ictinv.com',
    wing: 'HR',
    room: 'HR-202',
    assetKey: 'hr-desktop-1',
    status: 'closed',
    technician: 'farhana.tech@ictinv.com',
    daysAgo: 15,
    resolveAfterHours: 18,
    feedback: { rating: 5, comment: 'The payroll software is running normally now.' },
  },
  {
    title: 'Request to install design software',
    description: 'I need Adobe Photoshop installed on my office laptop for preparing presentation materials.',
    category: 'software_issue',
    priority: 'low',
    requester: 'tanvir@ictinv.com',
    wing: 'HR',
    room: 'HR-201',
    status: 'rejected',
    daysAgo: 5,
    note: 'Please submit a software procurement request through the Procurement wing first.',
  },
  {
    title: 'Projector display flickering in meeting room',
    description: 'The projector in the Procurement meeting room flickers and sometimes loses the display signal during presentations.',
    category: 'projector_issue',
    priority: 'high',
    requester: 'kamrul@ictinv.com',
    wing: 'PRC',
    room: 'PRC-103',
    assetKey: 'prc-projector',
    status: 'pending',
    daysAgo: 0,
  },
  {
    title: 'Desktop not booting after power surge',
    description: 'The desktop in FIN-202 does not power on after yesterday evening’s power surge. No display and no beep sound.',
    category: 'hardware_failure',
    priority: 'high',
    requester: 'mehedi@ictinv.com',
    wing: 'FIN',
    room: 'FIN-202',
    assetKey: 'fin-desktop-2',
    status: 'in_progress',
    technician: 'imran.tech@ictinv.com',
    daysAgo: 3,
    startAfterHours: 4,
    comment: { by: 'imran.tech@ictinv.com', text: 'Power supply unit is being tested. Will update shortly.', afterHours: 8 },
  },
  {
    title: 'Network switch port failure on 3rd floor',
    description: 'Two network ports connected to the 3rd floor switch are dead. The switch port LEDs are not lighting up.',
    category: 'network_issue',
    priority: 'critical',
    requester: 'admin@ictinv.com',
    wing: 'ICT',
    room: 'ICT-302',
    assetKey: 'ict-switch',
    status: 'resolved',
    technician: 'farhana.tech@ictinv.com',
    daysAgo: 10,
    resolveAfterHours: 6,
    feedback: { rating: 5, comment: 'Critical issue resolved very quickly.' },
  },
  {
    title: 'Printer is not connecting to network',
    description: 'The Legal wing printer cannot be reached over the network. Other computers cannot find it in the printer list.',
    category: 'printer_servicing',
    priority: 'medium',
    requester: 'farzana@ictinv.com',
    wing: 'LGL',
    room: 'LGL-401',
    assetKey: 'lgl-printer',
    status: 'closed',
    technician: 'tech@ictinv.com',
    daysAgo: 20,
    resolveAfterHours: 22,
    feedback: { rating: 4, comment: 'Working now, thank you.' },
  },
  {
    title: 'Internet down in Finance wing',
    description: 'The Finance wing has no internet since this morning. The router indicator is red and nobody can access the accounting system.',
    category: 'internet_issue',
    priority: 'high',
    requester: 'mehedi@ictinv.com',
    wing: 'FIN',
    room: 'FIN-202',
    status: 'pending',
    daysAgo: 1,
  },
  {
    title: 'Scanner software error on startup',
    description: 'The HR scanner software shows a TWAIN driver error whenever we try to scan a document.',
    category: 'scanner_servicing',
    priority: 'medium',
    requester: 'nusrat@ictinv.com',
    wing: 'HR',
    room: 'HR-202',
    assetKey: 'hr-scanner',
    status: 'assigned',
    technician: 'tech@ictinv.com',
    daysAgo: 2,
  },
  {
    title: 'Laptop battery draining quickly',
    description: 'The laptop battery now lasts less than one hour after a full charge. It was lasting around four hours before.',
    category: 'hardware_failure',
    priority: 'low',
    requester: 'kamrul@ictinv.com',
    wing: 'PRC',
    room: 'PRC-101',
    status: 'resolved',
    technician: 'farhana.tech@ictinv.com',
    daysAgo: 4,
    resolveAfterHours: 28,
    feedback: { rating: 5, comment: 'Battery diagnostics were done properly and a replacement was arranged.' },
  },
  {
    title: 'Internet issue in Administration reception',
    description: 'The reception computer keeps losing internet connection. Visitors cannot be registered in the system.',
    category: 'internet_issue',
    priority: 'medium',
    requester: 'arif@ictinv.com',
    wing: 'ADM',
    room: 'ADM-101',
    status: 'in_progress',
    technician: 'imran.tech@ictinv.com',
    daysAgo: 2,
    startAfterHours: 3,
  },
  {
    title: 'CPU fan making loud noise',
    description: 'The desktop fan in OPS-001 is making a loud grinding noise. It is disturbing the whole office.',
    category: 'cpu_servicing',
    priority: 'high',
    requester: 'rezaul@ictinv.com',
    wing: 'OPS',
    room: 'OPS-001',
    assetKey: 'ops-desktop-1',
    status: 'closed',
    technician: 'tech@ictinv.com',
    daysAgo: 25,
    resolveAfterHours: 10,
    feedback: { rating: 5, comment: 'Fan replaced and the machine is silent now.' },
  },
  {
    title: 'Legal document software license error',
    description: 'The legal document management software reports that the license has expired. We cannot open case files.',
    category: 'software_issue',
    priority: 'low',
    requester: 'farzana@ictinv.com',
    wing: 'LGL',
    room: 'LGL-401',
    assetKey: 'lgl-laptop-1',
    status: 'pending',
    daysAgo: 3,
  },
  {
    title: 'Printer queue stuck in ICT lab',
    description: 'The ICT lab printer queue is stuck with several old jobs and new print jobs are not processing.',
    category: 'printer_servicing',
    priority: 'high',
    requester: 'imran.tech@ictinv.com',
    wing: 'ICT',
    room: 'ICT-303',
    assetKey: 'ict-printer',
    status: 'resolved',
    technician: 'tech@ictinv.com',
    daysAgo: 7,
    resolveAfterHours: 12,
    feedback: { rating: 5, comment: 'Queue cleared and drivers updated. Great work.' },
  },
  {
    title: 'No internet in Operations server room',
    description: 'The Operations server room has no internet and the local router is showing a red WAN light. This is affecting the attendance device.',
    category: 'internet_issue',
    priority: 'critical',
    requester: 'shafiq@ictinv.com',
    wing: 'OPS',
    room: 'OPS-002',
    assetKey: 'ops-router',
    status: 'pending',
    daysAgo: 0,
  },
];

function buildActivities(def, ctx) {
  const { requester, technician, admin, createdAt, resolvedAt, closedAt, startedAt } = ctx;
  const activity = [
    {
      _id: new mongoose.Types.ObjectId(),
      type: 'created',
      message: `${requester.name} submitted this service request`,
      by: requester._id,
      at: createdAt,
    },
  ];

  if (technician) {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'assigned',
      message: `Assigned to ${technician.name}`,
      by: admin._id,
      at: hoursAfter(createdAt, 1.5),
      meta: { technicianId: technician._id },
    });
  }

  if (startedAt) {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'status',
      message: `${technician ? technician.name : 'ICT team'} started working on the request`,
      by: technician ? technician._id : admin._id,
      at: startedAt,
      meta: { status: 'in_progress' },
    });
  }

  if (def.comment) {
    const commenter = ctx.users[def.comment.by];
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'comment',
      message: def.comment.text,
      by: commenter._id,
      at: hoursAfter(createdAt, def.comment.afterHours || 5),
    });
  }

  if (resolvedAt) {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'status',
      message: `${technician ? technician.name : 'ICT team'} marked the request as resolved`,
      by: technician ? technician._id : admin._id,
      at: resolvedAt,
      meta: { status: 'resolved' },
    });
  }

  if (closedAt) {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'status',
      message: `${requester.name} closed the request`,
      by: requester._id,
      at: closedAt,
      meta: { status: 'closed' },
    });
  }

  if (def.status === 'rejected') {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'status',
      message: `${requester.name} cancelled the request${def.note ? ` — ${def.note}` : ''}`,
      by: requester._id,
      at: hoursAfter(createdAt, 3),
      meta: { status: 'rejected' },
    });
  }

  if (def.feedback) {
    activity.push({
      _id: new mongoose.Types.ObjectId(),
      type: 'feedback',
      message: `${requester.name} rated the service ${def.feedback.rating}/5${def.feedback.comment ? ` — ${def.feedback.comment}` : ''}`,
      by: requester._id,
      at: hoursAfter(resolvedAt || createdAt, 2),
      meta: { rating: def.feedback.rating },
    });
  }

  activity.sort((a, b) => new Date(a.at) - new Date(b.at));
  return activity;
}

async function seedDatabase({ reset = true, log = () => {} } = {}) {
  if (!reset) {
    const existing = await User.countDocuments();
    if (existing > 0) {
      return { seeded: false, skipped: true, message: 'Database already contains users. Use reset: true to reseed.' };
    }
  }

  if (reset) {
    log('Clearing existing collections...');
    await Promise.all([
      Requisition.deleteMany({}),
      Asset.deleteMany({}),
      User.deleteMany({}),
      Room.deleteMany({}),
      Wing.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  }

  log('Creating wings and rooms...');
  const wings = await Wing.insertMany(WING_SEED);
  const wingMap = {};
  wings.forEach((wing) => {
    wingMap[wing.code] = wing;
  });

  const roomDocs = [];
  Object.entries(ROOM_SEED).forEach(([code, rooms]) => {
    const wing = wingMap[code];
    rooms.forEach(([roomNumber, type, capacity]) => {
      roomDocs.push({
        roomNumber,
        wing: wing._id,
        floor: wing.floor,
        type,
        capacity,
      });
    });
  });
  await Room.insertMany(roomDocs);

  log('Creating employee accounts...');
  const passwordHashes = {
    'Admin@123': await bcrypt.hash('Admin@123', 10),
    'Tech@123': await bcrypt.hash('Tech@123', 10),
    'Emp@123': await bcrypt.hash('Emp@123', 10),
  };

  const userDocs = USER_SEED.map((user) => ({
    name: user.name,
    email: user.email,
    password: passwordHashes[user.password],
    role: user.role,
    employeeId: user.employeeId,
    designation: user.designation,
    phone: user.phone,
    wing: wingMap[user.wing]._id,
    room: user.room,
    avatarColor: user.avatarColor,
    isActive: true,
  }));

  const users = await User.insertMany(userDocs);
  const userMap = {};
  users.forEach((user) => {
    userMap[user.email] = user;
  });
  const admin = userMap['admin@ictinv.com'];

  log('Creating ICT asset register...');
  const assetKeyToTag = {};
  const assetDocs = ASSET_SEED.map((item, index) => {
    const assetTag = `ICT-${YEAR}-${String(index + 1).padStart(4, '0')}`;
    if (item.key) assetKeyToTag[item.key] = assetTag;
    return {
      assetTag,
      name: item.name,
      category: item.category,
      brand: item.brand || '',
      model: item.model || '',
      serialNumber: `SN-${YEAR}-${String(index + 1).padStart(5, '0')}`,
      status: item.status || 'in_use',
      condition: item.condition || 'good',
      purchaseDate: item.purchaseDate || daysAgo(365),
      warrantyExpiry: item.warrantyExpiry || daysFromNow(240),
      price: item.price || 0,
      wing: wingMap[item.wing]._id,
      room: item.room,
      assignedTo: item.assignedTo ? userMap[item.assignedTo]._id : null,
      specs: item.specs || '',
      notes: '',
      createdBy: admin._id,
    };
  });

  const assets = await Asset.insertMany(assetDocs);
  const assetByTag = {};
  assets.forEach((asset) => {
    assetByTag[asset.assetTag] = asset;
  });

  log('Creating service requisitions...');
  const requisitionDocs = REQUISITION_SEED.map((def, index) => {
    const requester = userMap[def.requester];
    const technician = def.technician ? userMap[def.technician] : null;
    const createdAt = daysAgo(def.daysAgo, 8 + (index % 5));
    const priority = def.priority;
    const dueDate = dueDateFor(priority, createdAt);
    const asset = def.assetKey ? assetByTag[assetKeyToTag[def.assetKey]] : null;

    let startedAt = null;
    let resolvedAt = null;
    let closedAt = null;

    if (['in_progress', 'resolved', 'closed'].includes(def.status)) {
      startedAt = hoursAfter(createdAt, def.startAfterHours || 4);
    }
    if (['resolved', 'closed'].includes(def.status)) {
      resolvedAt = hoursAfter(createdAt, def.resolveAfterHours || 24);
    }
    if (def.status === 'closed') {
      closedAt = hoursAfter(resolvedAt, 20);
    }

    const activity = buildActivities(def, {
      requester,
      technician,
      admin,
      users: userMap,
      createdAt,
      startedAt,
      resolvedAt,
      closedAt,
    });

    const lastAt = activity.reduce(
      (latest, item) => (new Date(item.at) > new Date(latest) ? item.at : latest),
      createdAt
    );

    return {
      _id: new mongoose.Types.ObjectId(),
      ticketNo: `REQ-${YEAR}-${String(index + 1).padStart(4, '0')}`,
      title: def.title,
      description: def.description,
      category: def.category,
      priority,
      status: def.status,
      requester: requester._id,
      wing: wingMap[def.wing]._id,
      room: def.room,
      asset: asset ? asset._id : null,
      assignedTo: technician ? technician._id : null,
      contactPhone: requester.phone,
      dueDate,
      startedAt,
      resolvedAt,
      closedAt,
      resolution:
        ['resolved', 'closed'].includes(def.status) ? RESOLUTIONS[def.category] || RESOLUTIONS.other : '',
      feedback: def.feedback
        ? {
            rating: def.feedback.rating,
            comment: def.feedback.comment || '',
            at: hoursAfter(resolvedAt, 2),
          }
        : null,
      activity,
      createdAt,
      updatedAt: lastAt,
    };
  });

  await Requisition.collection.insertMany(requisitionDocs);

  await Promise.all([
    Counter.findByIdAndUpdate(
      `requisition-${YEAR}`,
      { $set: { seq: requisitionDocs.length } },
      { upsert: true }
    ),
    Counter.findByIdAndUpdate(
      `asset-${YEAR}`,
      { $set: { seq: assetDocs.length } },
      { upsert: true }
    ),
  ]);

  const result = {
    seeded: true,
    year: YEAR,
    wings: wings.length,
    rooms: roomDocs.length,
    employees: users.length,
    assets: assets.length,
    requisitions: requisitionDocs.length,
    credentials: [
      { role: 'Administrator', email: 'admin@ictinv.com', password: 'Admin@123' },
      { role: 'Technician', email: 'tech@ictinv.com', password: 'Tech@123' },
      { role: 'Employee', email: 'employee@ictinv.com', password: 'Emp@123' },
    ],
  };

  log('Seed complete.');
  return result;
}

module.exports = { seedDatabase };
