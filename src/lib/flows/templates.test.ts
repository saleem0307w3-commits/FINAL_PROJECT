import { describe, expect, it } from "vitest";

import { getFlowTemplate, listFlowTemplates } from "./templates";
import { validateFlowForActivation } from "./validate";

describe("flow templates", () => {
  it("ships a long electronics shop template with unique node keys", () => {
    const template = getFlowTemplate("electronics_shop");
    expect(template).not.toBeNull();
    expect(template!.nodes.length).toBeGreaterThanOrEqual(30);
    expect(new Set(template!.nodes.map((n) => n.node_key)).size).toBe(
      template!.nodes.length,
    );
  });

  it("keeps every template activation-ready with no orphan nodes", () => {
    for (const template of listFlowTemplates()) {
      const issues = validateFlowForActivation(
        {
          name: template.name,
          trigger_type: template.trigger_type,
          trigger_config: template.trigger_config as Record<string, unknown>,
          entry_node_id: template.entry_node_id,
        },
        template.nodes.map((n) => ({
          node_key: n.node_key,
          node_type: n.node_type,
          config: n.config as Record<string, unknown>,
        })),
      );
      expect(issues, `${template.slug}: ${JSON.stringify(issues)}`).toEqual([]);
    }
  });
});
