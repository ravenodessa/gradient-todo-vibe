import { createFileRoute } from "@tanstack/react-router";

import { SEO } from "@/components/SEO";
import { useLanguage } from "@/hooks/useLanguage";
import { Link } from "@/lib/router-compat";

export const Route = createFileRoute("/privacy")({
  component: Privacy,
});

const content = {
  en: {
    title: "Privacy policy",
    description: "What Todo List stores about you, why, and how to delete it.",
    back: "Back to the app",
    sections: [
      {
        heading: "What we store",
        items: [
          "Your email address, used to sign you in. If you sign in with Google, we receive your email address and name from Google.",
          "Your tasks: titles, notes, dates, repeat settings, order, and whether they are completed or archived.",
          "Your favorite tasks, display name, profile picture and interface language, if you set them.",
        ],
      },
      {
        heading: "Why we store it",
        items: [
          "Only to show your tasks to you on every device where you sign in, on the website and in the phone app.",
          "We do not sell your data and do not use it for advertising.",
        ],
      },
      {
        heading: "Using the phone app without an account",
        items: ["Without an account, your tasks are kept on that phone only and are not sent anywhere."],
      },
      {
        heading: "Deleting your data",
        items: [
          "In the phone app, open Account and choose Delete account. Your account, tasks, favorites and profile are removed for good.",
          "You can delete any single task at any time.",
        ],
      },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    description: "Что Todo List хранит о вас, зачем и как это удалить.",
    back: "Вернуться в приложение",
    sections: [
      {
        heading: "Что мы храним",
        items: [
          "Ваш email — для входа. При входе через Google мы получаем от Google ваш email и имя.",
          "Ваши задачи: названия, заметки, даты, настройки повтора, порядок, отметки о выполнении и архиве.",
          "Избранные задачи, отображаемое имя, фото профиля и язык интерфейса — если вы их указали.",
        ],
      },
      {
        heading: "Зачем",
        items: [
          "Только чтобы показывать ваши задачи вам на всех устройствах, где вы вошли: на сайте и в приложении для телефона.",
          "Мы не продаём ваши данные и не используем их для рекламы.",
        ],
      },
      {
        heading: "Приложение для телефона без аккаунта",
        items: ["Без аккаунта задачи хранятся только на этом телефоне и никуда не отправляются."],
      },
      {
        heading: "Удаление данных",
        items: [
          "В приложении для телефона откройте «Аккаунт» и выберите «Удалить аккаунт». Аккаунт, задачи, избранное и профиль удаляются навсегда.",
          "Любую отдельную задачу можно удалить в любой момент.",
        ],
      },
    ],
  },
} as const;

function Privacy() {
  const { language } = useLanguage();
  const page = content[language === "ru" ? "ru" : "en"];
  return (
    <main className="min-h-screen bg-linear-to-br from-primary/10 via-secondary/10 to-accent/10 px-4 py-10">
      <SEO title={`${page.title} — Todo List`} description={page.description} path="/privacy" />
      <article className="glass-effect mx-auto max-w-2xl rounded-2xl border border-white/20 p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground">{page.title}</h1>
        {page.sections.map((section) => (
          <section key={section.heading} className="mt-6">
            <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <Link to="/" className="mt-8 inline-block text-sm font-medium text-primary underline">
          {page.back}
        </Link>
      </article>
    </main>
  );
}
