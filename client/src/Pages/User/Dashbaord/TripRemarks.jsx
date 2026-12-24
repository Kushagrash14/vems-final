import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input, message } from "antd";
import { Check, ChevronDown, ChevronUp, MessageSquare, Plus } from "lucide-react";
import api from "../../../../services/API/Api/api";
import "./TripRemarks.css";

const DEPARTMENTS = {
  atGate: "Security",
  storeSite: "Store",
  dispatchSite: "Dispatch",
};

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function TripRemarks({ tripId, remarks = [], user }) {
  const queryClient = useQueryClient();
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const department = DEPARTMENTS[user?.workLocation];
  const canAdd = user?.role === "user" && !!department;
  const entries = (Array.isArray(remarks) ? [...remarks] : []).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );
  const visibleEntries = expanded ? entries : entries.slice(0, 2);
  const inputId = `trip-remark-${tripId}`;

  const saveRemark = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const text = draft.trim();
    if (!text || text.length > 1000) {
      setError("Enter a remark between 1 and 1000 characters.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post(`/trip/${tripId}/remarks`, { text });
      const queryKey = ["vehicle-trip", tripId];
      // Stop an older poll response from hiding the newly saved note.
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, (current) => {
        if (!current) return current;
        const existing = Array.isArray(current.remarks) ? current.remarks : [];
        if (existing.some((remark) => remark._id === data.remark._id)) return current;
        return { ...current, remarks: [...existing, data.remark] };
      });
      void queryClient.invalidateQueries({ queryKey, exact: true });
      setDraft("");
      setComposing(false);
      message.success("Remark added");
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Could not save your remark. Please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <section className="trip-remarks" aria-labelledby={`remarks-heading-${tripId}`}>
      <div className="trip-remarks__heading">
        <div className="trip-remarks__title" id={`remarks-heading-${tripId}`}>
          <MessageSquare size={14} aria-hidden="true" />
          <h3>Remarks</h3>
          {entries.length > 0 && <span className="trip-remarks__count">{entries.length}</span>}
        </div>
        {canAdd && !composing && (
          <Button size="small" className="trip-remarks__add" icon={<Plus size={13} />} onClick={() => setComposing(true)}>
            Add Remark
          </Button>
        )}
      </div>

      <div className="trip-remarks__panel">
        {composing && (
          <form className="trip-remarks__composer" onSubmit={saveRemark}>
            <div className="trip-remarks__composer-heading">
              <label htmlFor={inputId}>Add a remark <span>(optional)</span></label>
              <span className={`trip-remarks__badge trip-remarks__badge--${department.toLowerCase()}`}>{department}</span>
            </div>
            <Input.TextArea
              id={inputId}
              autoFocus
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setError(""); }}
              placeholder="Add an update for this trip..."
              maxLength={1000}
              showCount
              autoSize={{ minRows: 3, maxRows: 6 }}
              disabled={saving}
              status={error ? "error" : undefined}
              aria-invalid={!!error}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
            {error && <p id={`${inputId}-error`} className="trip-remarks__error" role="alert">{error}</p>}
            <div className="trip-remarks__composer-footer">
              <span>Shared with everyone who can access this trip.</span>
              <div className="trip-remarks__composer-actions">
                <Button size="small" disabled={saving} onClick={() => { setComposing(false); setDraft(""); setError(""); }}>Cancel</Button>
                <Button size="small" type="primary" htmlType="submit" loading={saving} disabled={!draft.trim()} icon={!saving && <Check size={13} />}>
                  Save Remark
                </Button>
              </div>
            </div>
          </form>
        )}

        {entries.length === 0 ? (
          <div className="trip-remarks__empty">
            <span className="trip-remarks__empty-icon"><MessageSquare size={17} aria-hidden="true" /></span>
            <div>
              <p>No remarks yet</p>
              <span>{canAdd ? "Add a note whenever there is an update to share." : "Trip updates from Security, Store and Dispatch will appear here."}</span>
            </div>
          </div>
        ) : (
          <div className="trip-remarks__list" aria-live="polite">
            {visibleEntries.map((remark) => {
              const location = [...new Set([remark.factoryName, remark.siteName, remark.blockName].filter(Boolean))].join(" / ");
              return (
                <article className="trip-remarks__entry" key={remark._id}>
                  <div className="trip-remarks__entry-heading">
                    <div className="trip-remarks__author">
                      <span className={`trip-remarks__badge trip-remarks__badge--${remark.department.toLowerCase()}`}>{remark.department}</span>
                      <span className="trip-remarks__name">{remark.authorName}</span>
                    </div>
                    <time dateTime={remark.createdAt}>{timeFormatter.format(new Date(remark.createdAt))}</time>
                  </div>
                  {location && <div className="trip-remarks__location">{location}</div>}
                  <p className="trip-remarks__text">{remark.text}</p>
                </article>
              );
            })}
          </div>
        )}
        {entries.length > 2 && (
          <button type="button" className="trip-remarks__toggle" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
            {expanded ? "Show latest 2" : `View all ${entries.length} remarks`}
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
      </div>
    </section>
  );
}
