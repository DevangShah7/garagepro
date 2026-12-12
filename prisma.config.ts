import { definePrismaConfig } from '@prisma/cli-engine'

export default definePrismaConfig({
  orm: {
    adapter: 'postgresql',
    family: 'prisma',
    target: '@prisma/client',
  },
})