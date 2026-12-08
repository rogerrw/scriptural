import prisma from '@/prisma';
export const getUserById = async (id: string) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { role: true, viewMode: true, lightTheme: true, darkTheme: true, image: true },
    });

    return user;
  } catch (error) {
    throw error;
  }
};

export const getUserByEmail = async (email: string) => {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, password: true, emailVerified: true },
    });
    return user;
  } catch (error) {
    throw error;
  }
};
