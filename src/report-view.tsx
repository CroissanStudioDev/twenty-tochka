import { useSelectedRecordIds, useSelectedObjectMetadata } from "twenty-sdk/front-component";
import { readDeal } from "./opportunity";
import { RestApiClient } from "twenty-client-sdk/rest";
import { useEffect, useState, useRef } from "react";
import { MainButton, TextInput } from "twenty-ui/components/input";
import { useTheme } from "twenty-ui/theme";
import type { report } from "./report";
type Reply = Awaited<ReturnType<typeof report>>;
const money = (n: number, currency: string) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency }).format(n);
const loadDeal = (dealId: string) =>
  new RestApiClient()
    .get<unknown>("/rest/opportunities/" + dealId, {
      query: {
        fields: "id,tochkaInvoiceNumber,tochkaInvoiceDate,tochkaInvoiceRub,tochkaPayerInn",
        depth: 0,
      },
    })
    .then((raw) => readDeal(raw, dealId));
export const DealWidget = () => {
  const ids = useSelectedRecordIds();
  const meta = useSelectedObjectMetadata();
  if (ids.length !== 1 || meta?.nameSingular !== "opportunity" || !/^[a-f0-9-]{36}$/iu.test(ids[0]))
    return <p>Откройте одну сделку.</p>;
  return <ReportView key={ids[0]} dealId={ids[0]} />;
};
export const ReportView = ({ dealId }: { dealId?: string }) => {
  const theme = useTheme();
  const [form, setForm] = useState({
    number: "",
    issued: "",
    payerInn: "",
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
  const [status, setStatus] = useState(dealId ? "loading" : "ready");
  const [revision, reload] = useState(0);
  useEffect(() => {
    if (!dealId) return;
    let active = true;
    setStatus("loading");
    setResponse(undefined);
    void loadDeal(dealId)
      .then((values) => {
        if (!active) return;

        setForm((prev) => ({ ...prev, ...values }));
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [dealId, revision]);
  if (status === "loading") return <p role="status">Загружаем сделку…</p>;
  if (status === "error")
    return (
      <div>
        <p role="alert">
          Проверьте ИНН, номер, дату и сумму счёта в сделке и проверьте доступ к полям.
        </p>
        <MainButton onClick={() => reload((v) => v + 1)}>Повторить</MainButton>
      </div>
    );
  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setResponse(undefined);
    try {
      if (dealId) {
        const live = await loadDeal(dealId);
        if (
          live.payerInn !== form.payerInn ||
          live.number !== form.number ||
          live.amount !== form.amount ||
          live.issued !== form.issued
        ) {
          setResponse({
            error: "Данные сделки изменились. Нажмите «Перечитать сделку» и проверьте значения.",
          });
          return;
        }
      }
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
        {dealId && (
          <div>
            <p>Реквизиты из сделки. Совпадение по счёту требует сверки плательщика.</p>
            <MainButton disabled={loading} onClick={() => reload((v) => v + 1)}>
              Перечитать сделку
            </MainButton>
          </div>
        )}
        <TextInput
          label="Номер счёта без №"
          value={form.number}
          disabled={loading || !!dealId}
          onValueChange={(v) => change({ number: v })}
        />
        <TextInput
          label="Дата счёта · ГГГГ-ММ-ДД"
          value={form.issued}
          disabled={loading || !!dealId}
          onValueChange={(v) => change({ issued: v })}
        />
        <TextInput
          label="Сумма в рублях"
          value={form.amount}
          disabled={loading || !!dealId}
          onValueChange={(v) => change({ amount: v })}
        />
        {dealId && (
          <p>
            {form.payerInn
              ? "Сверяем ИНН плательщика из сделки."
              : "ИНН отсутствует. Проверьте плательщика вручную."}
          </p>
        )}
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
                Только кандидаты за указанные даты.{" "}
                {r.payerChecked ? "Применён фильтр по ИНН плательщика." : "ИНН не проверялся."}{" "}
                Проводки не создаются.
              </small>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
