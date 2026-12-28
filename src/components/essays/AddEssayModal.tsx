import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToastStore";
import { makeEssay } from "@/lib/factories";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormRow, Input, Select, Textarea } from "@/components/ui/Field";
import type { EssayStatus } from "@/types";

export function AddEssayModal({
  open,
  onClose,
  onCreated,
  universityId,
}: {
  open: boolean;
  onClose: () => void;
  universityId: string;
  onCreated: (id: string) => void;
}) {
  const addEssay = useAppStore((s) => s.addEssay);

  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [wordLimit, setWordLimit] = useState("");
  const [status, setStatus] = useState<EssayStatus>("Draft");

  function reset() {
    setTitle("");
    setPrompt("");
    setWordLimit("");
    setStatus("Draft");
  }

  function handleSubmit() {
    if (!title.trim()) {
      toast("Essay title is required.");
      return;
    }
    const draft = makeEssay({
      universityId,
      title: title.trim(),
      prompt,
      wordLimit: parseInt(wordLimit, 10) || 0,
      status,
    });
    addEssay(draft);
    onCreated(draft.id);
    toast("Essay added.", "success");
    reset();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Essay"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit}>
            Add
          </Button>
        </>
      }
    >
      <div className="grid gap-3.5">
        <Select
          aria-label="Essay starter"
          defaultValue=""
          onChange={(e) => {
            const option = e.target.selectedOptions[0];
            if (option.value && !prompt.trim()) {
              if (!title.trim()) setTitle(option.text);
              setPrompt(option.value);
            }
            e.target.value = "";
          }}
          disabled={!!prompt.trim()}
        >
          <option value="">Optional writing starter</option>
          <option value="Which specific opportunity here connects to work you have already done? What would you contribute?">
            Why this college?
          </option>
          <option value="Describe a moment you changed your mind. What did you do differently afterward?">
            A turning point
          </option>
          <option value="Tell a story about a community you belong to. What did you learn from one person in it?">
            Community
          </option>
          <option value="What question drives your graduate study? Connect your preparation and a specific project to this program’s faculty, methods and your goals.">
            Statement of purpose
          </option>
          <option value="Identify an open research question, summarize what is known and explain your methods, constraints and expected contribution.">
            Research proposal
          </option>
          <option value="Describe your preparation for a teaching or research assistantship. Give an example of mentoring, teaching or research and explain what you learned.">
            Assistantship statement
          </option>
          <option value="What have you built at your current school, and what specific next step motivates a transfer?">
            Transfer goals
          </option>
        </Select>
        <FormRow label="Title" htmlFor="m_essay_title" required>
          <Input
            id="m_essay_title"
            placeholder="e.g., Why this college?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormRow>
        <FormRow label="Prompt" htmlFor="m_essay_prompt">
          <Textarea
            id="m_essay_prompt"
            placeholder="Paste the prompt…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </FormRow>
        <FormRow label="Word limit" htmlFor="m_essay_limit">
          <Input
            id="m_essay_limit"
            type="number"
            min={0}
            placeholder="e.g., 250"
            value={wordLimit}
            onChange={(e) => setWordLimit(e.target.value)}
          />
        </FormRow>
        <FormRow label="Status" htmlFor="m_essay_status">
          <Select
            id="m_essay_status"
            value={status}
            onChange={(e) => setStatus(e.target.value as EssayStatus)}
          >
            <option>Not started</option>
            <option>Draft</option>
            <option>Revised</option>
            <option>Final</option>
          </Select>
        </FormRow>
      </div>
    </Modal>
  );
}
