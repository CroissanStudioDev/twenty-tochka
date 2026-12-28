import {
  defineFrontComponent,
  PageLayoutType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from "twenty-sdk/define";
import { RestApiClient } from "twenty-client-sdk/rest";
import { useState, useRef } from "react";
import { MainButton, TextInput } from "twenty-ui/components/input";
import { useTheme } from "twenty-ui/theme";
import {
  MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  APP_DISPLAY_NAME,
  APP_DESCRIPTION,
} from "../constants/universal-identifiers";
import type { report } from "../report";
type Reply = Awaited<ReturnType<typeof report>>;
const money = (n: number, currency: string) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency }).format(n);
const MainPage = () => {
  const theme = useTheme();
  const [form, setForm] = useState({
    number: "",
    issued: "",
    amount: "",
    start: new Date(Date.now() + 10800000 - 6 * 86400000).toISOString().slice(0, 10),
  });
  const [response, setResponse] = useState<Reply>();
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const change = (patch: Partial<typeof form>) => {
    setResponse(undefined);
    setForm((prev) => ({ ...prev, ...patch }));
  };
  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setResponse(undefined);
    try {
      const reply = await new RestApiClient().post<Reply>("/s/croissan/tochka/report", form);
      if (!reply?.result && !reply?.error) throw new Error();
      setResponse(reply);
    } catch {
      setResponse({
        error: "Не удалось получить ответ от Twenty. Проверьте настройки приложения.",
      });
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };
  const r = response?.result;
  const line = {
    display: "flex",
    justifyContent: "space-between",
    gap: theme.spacing[2],
    paddingBlock: theme.spacing[2],
    borderBottom: "1px solid " + theme.border.color.light,
  };
  return (
    <div
      style={{
        height: "100%",
        overflowY: "auto",
        color: theme.font.color.primary,
        overflowWrap: "anywhere",
      }}
    >
      <div
        style={{
          display: "grid",
          gap: theme.spacing[4],
          maxWidth: 620,
          margin: "0 auto",
          padding: theme.spacing[5],
        }}
      >
        <strong style={{ fontSize: theme.font.size.xl }}>Проверка счёта</strong>
        <div style={{ color: theme.font.color.secondary, lineHeight: 1.55 }}>
          Закажите выписку с выбранной даты по сегодня. Время московское. Проверьте плательщика в
          банке перед любым решением.
        </div>
        <TextInput
          label="Номер счёта без №"
          value={form.number}
          disabled={loading}
          onValueChange={(v) => change({ number: v })}
        />
        <TextInput
          label="Дата счёта · ГГГГ-ММ-ДД"
          value={form.issued}
          disabled={loading}
          onValueChange={(v) => change({ issued: v })}
        />
        <TextInput
          label="Сумма в рублях"
          value={form.amount}
          disabled={loading}
          onValueChange={(v) => change({ amount: v })}
        />
        <TextInput
          label="Начало выписки · ГГГГ-ММ-ДД"
          value={form.start}
          disabled={loading}
          onValueChange={(v) => change({ start: v })}
        />
        <MainButton loading={loading} disabled={loading} onClick={run}>
          Проверить выписку
        </MainButton>
        <div aria-live="polite">
          {response?.error && <p role="alert">{response.error}</p>}
          {r && (
            <section
              style={{
                background: theme.background.secondary,
                padding: theme.spacing[4],
                borderRadius: theme.border.radius.md,
              }}
            >
              <strong>
                {r.start} — {r.end}
              </strong>
              <p>
                {r.matches.length === 0
                  ? "Совпадений не найдено"
                  : r.received === r.expected
                    ? "Сумма совпадает"
                    : r.received > r.expected
                      ? "Сумма выше счёта"
                      : "Сумма ниже счёта"}
              </p>
              <div>
                По назначению · {money(r.received / 100, "RUB")} из {money(r.expected / 100, "RUB")}
              </div>
              {r.matches.map((m, i) => (
                <div key={i} style={line}>
                  <span>{m.day}</span>
                  <strong>{money(m.minor / 100, "RUB")}</strong>
                </div>
              ))}
              <p>
                Другие счета · {r.other} &nbsp; Требуют разбора · {r.review}
              </p>
              <small>
                Только кандидаты за указанные даты. ИНН не проверялся. Проводки не создаются.
              </small>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
export default defineFrontComponent({
  universalIdentifier: MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  component: MainPage,
  widgetAvailability: {
    pageLayoutType: PageLayoutType.RECORD_PAGE,
    objectUniversalIdentifiers: [
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
    ],
  },
});
