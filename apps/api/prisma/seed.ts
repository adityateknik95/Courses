import { CourseLevel, CourseStatus, LessonType, PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Local development accounts only. All share this password.
const DEV_PASSWORD = 'password123';

async function main() {
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.test' },
    update: {},
    create: { email: 'admin@example.test', name: 'Admin', passwordHash, role: Role.ADMIN },
  });
  const instructor = await prisma.user.upsert({
    where: { email: 'instructor@example.test' },
    update: {},
    create: {
      email: 'instructor@example.test',
      name: 'Asha Instructor',
      passwordHash,
      role: Role.INSTRUCTOR,
      instructorProfile: { create: { bio: 'Full-stack engineer and teacher.' } },
    },
  });
  await prisma.user.upsert({
    where: { email: 'learner@example.test' },
    update: {},
    create: { email: 'learner@example.test', name: 'Lee Learner', passwordHash },
  });

  const dev = await prisma.category.upsert({
    where: { slug: 'development' },
    update: {},
    create: { name: 'Development', slug: 'development' },
  });
  await prisma.category.upsert({
    where: { slug: 'design' },
    update: {},
    create: { name: 'Design', slug: 'design' },
  });

  await prisma.course.upsert({
    where: { slug: 'intro-to-typescript' },
    update: {},
    create: {
      slug: 'intro-to-typescript',
      title: 'Intro to TypeScript',
      description: 'Types, interfaces and generics from zero. A free starter course.',
      pricePaise: 0,
      level: CourseLevel.BEGINNER,
      status: CourseStatus.PUBLISHED,
      publishedAt: new Date(),
      instructorId: instructor.id,
      categoryId: dev.id,
      sections: {
        create: [
          {
            title: 'Getting started',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Why TypeScript?',
                  type: LessonType.ARTICLE,
                  position: 1,
                  isPreview: true,
                  body: '# Why TypeScript?\n\nTypeScript adds static types to JavaScript so you catch bugs before running your code.',
                },
                {
                  title: 'Basic types',
                  type: LessonType.ARTICLE,
                  position: 2,
                  body: '# Basic types\n\n`string`, `number`, `boolean`, arrays and tuples.',
                },
                {
                  title: 'Check your understanding',
                  type: LessonType.QUIZ,
                  position: 3,
                  quiz: {
                    create: {
                      passScore: 50,
                      questions: {
                        create: [
                          {
                            prompt: 'Which keyword declares a type alias?',
                            options: ['interface', 'type', 'alias', 'typedef'],
                            answerIndex: 1,
                            position: 1,
                          },
                          {
                            prompt: 'When are TypeScript types checked?',
                            options: ['At runtime', 'At compile time', 'Never', 'By the browser'],
                            answerIndex: 1,
                            position: 2,
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.course.upsert({
    where: { slug: 'nestjs-in-production' },
    update: {},
    create: {
      slug: 'nestjs-in-production',
      title: 'NestJS in Production',
      description: 'Build, test and deploy a modular NestJS backend with Postgres, Redis and queues.',
      pricePaise: 149_900,
      level: CourseLevel.INTERMEDIATE,
      status: CourseStatus.PUBLISHED,
      publishedAt: new Date(),
      instructorId: instructor.id,
      categoryId: dev.id,
      sections: {
        create: [
          {
            title: 'Architecture',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Modular monoliths',
                  type: LessonType.ARTICLE,
                  position: 1,
                  isPreview: true,
                  body: '# Modular monoliths\n\nOne deployable, strict module boundaries.',
                },
                { title: 'Queues with BullMQ', type: LessonType.VIDEO, position: 2 },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'LAUNCH20' },
    update: {},
    create: { code: 'LAUNCH20', percentOff: 20 },
  });

  console.log(`Seeded. Dev accounts (password "${DEV_PASSWORD}"): ${admin.email}, instructor@example.test, learner@example.test`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
