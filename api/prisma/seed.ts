import { PrismaClient, LeadStatus, LeadSource } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('demo-password-123', 10);

  const user = await prisma.user.upsert({
    where: { email: 'demo@leadflow.dev' },
    update: {},
    create: { email: 'demo@leadflow.dev', name: 'Demo User', passwordHash },
  });

  let campaign = await prisma.campaign.findFirst({
    where: { userId: user.id, name: 'Demo campaign' },
  });
  if (!campaign) {
    campaign = await prisma.campaign.create({
      data: { userId: user.id, name: 'Demo campaign', tone: 'friendly', fromName: 'Demo Team' },
    });
  }

  const demoLeads: {
    name: string;
    email: string;
    company: string;
    status: LeadStatus;
    source: LeadSource;
  }[] = [
    {
      name: 'Priya Sharma',
      email: 'priya@brightpath.example',
      company: 'BrightPath Logistics',
      status: LeadStatus.new,
      source: LeadSource.form,
    },
    {
      name: 'Rahul Mehta',
      email: 'rahul@nova.example',
      company: 'Nova Retail',
      status: LeadStatus.awaiting_approval,
      source: LeadSource.csv,
    },
    {
      name: 'Ana Costa',
      email: 'ana@orbit.example',
      company: 'Orbit Studio',
      status: LeadStatus.contacted,
      source: LeadSource.webhook,
    },
  ];

  for (const lead of demoLeads) {
    await prisma.lead.upsert({
      where: { campaignId_email: { campaignId: campaign.id, email: lead.email } },
      update: {},
      create: { ...lead, userId: user.id, campaignId: campaign.id },
    });
  }

  console.log('Seed complete: 1 user, 1 campaign, 3 leads');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
