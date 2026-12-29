import type {
  ServerLocalAgentCommand,
  ServerLocalAgentInventory,
} from "@t3tools/contracts/localAgents";
import {
  parseLocalAgentCommandJsonDocument,
  parseLocalAgentCommandMarkdownDocument,
  parseLocalAgentSkillDocument,
  renderLocalAgentCommandPromptTemplate,
} from "@t3tools/shared/localAgents";

const LOCAL_SKILL_TOKEN_REGEX = /(^|\s)\$([a-zA-Z][a-zA-Z0-9:_-]*)(?=\s|$)/g;

function normalizePromptAfterSkillRemoval(prompt: string): string {
  return prompt
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n +/g, "\n")
    .trim();
}

function parseStandaloneLocalCommandInvocation(
  prompt: string,
  inventory: ServerLocalAgentInventory,
): { command: ServerLocalAgentCommand; arguments: string } | null {
  const trimmedPrompt = prompt.trim();
  const match = /^\/([a-zA-Z][a-zA-Z0-9:_-]*)(?:\s+(.*))?$/s.exec(trimmedPrompt);
  if (!match) {
    return null;
  }

  const commandName = match[1] ?? "";
  const localCommand = inventory.commands.find((command) => command.name === commandName);
  if (!localCommand) {
    return null;
  }

  return {
    command: localCommand,
    arguments: match[2]?.trim() ?? "",
  };
}

// Fork: V2 clients read workspace files through atom commands, so callers
// supply the reader (the old EnvironmentApi object no longer exists).
function readProjectFile(
  input: { readonly readFileContents: (relativePath: string) => Promise<string> },
  relativePath: string,
): Promise<string> {
  return input.readFileContents(relativePath);
}

function buildLocalSkillContextBlock(input: {
  skills: ReadonlyArray<{
    name: string;
    path: string;
    contents: string;
  }>;
  userPrompt: string;
}): string {
  const intro =
    input.skills.length === 1
      ? "Apply the following project-local skill while responding to the user's request."
      : "Apply the following project-local skills while responding to the user's request.";
  const skillBlocks = input.skills.map(
    (skill) =>
      `<project-skill name="${skill.name}" path="${skill.path}">\n${skill.contents}\n</project-skill>`,
  );

  const context = `${intro}\n\n${skillBlocks.join("\n\n")}`;
  if (input.userPrompt.trim().length === 0) return context;
  // oxlint-disable-next-line t3code/no-untranslated-copy -- prompt text sent to the agent
  return `${context}\n\nUser request:\n${input.userPrompt.trim()}`;
}

async function expandLocalCommandPrompt(input: {
  readFileContents: (relativePath: string) => Promise<string>;
  cwd: string;
  prompt: string;
  inventory: ServerLocalAgentInventory;
}): Promise<string> {
  const invocation = parseStandaloneLocalCommandInvocation(input.prompt, input.inventory);
  if (!invocation) {
    return input.prompt;
  }

  const contents = await readProjectFile(input, invocation.command.path);
  const parsed = invocation.command.path.endsWith("/command.json")
    ? parseLocalAgentCommandJsonDocument({
        contents,
        defaultName: invocation.command.name,
        path: invocation.command.path,
      })
    : parseLocalAgentCommandMarkdownDocument({
        contents,
        defaultName: invocation.command.name,
        path: invocation.command.path,
      });

  const promptTemplate = renderLocalAgentCommandPromptTemplate(
    parsed.promptTemplate,
    invocation.arguments,
  );
  if (!promptTemplate) {
    throw new Error(`Project command "${invocation.command.name}" did not resolve to a prompt.`);
  }

  return promptTemplate;
}

async function expandLocalSkillPrompt(input: {
  readFileContents: (relativePath: string) => Promise<string>;
  cwd: string;
  prompt: string;
  inventory: ServerLocalAgentInventory;
}): Promise<string> {
  const localSkillByName = new Map(
    input.inventory.skills.map((skill) => [skill.name, skill] as const),
  );
  const orderedLocalSkillNames: string[] = [];
  const referencedLocalSkillNames = new Set<string>();
  const strippedPrompt = input.prompt.replace(
    LOCAL_SKILL_TOKEN_REGEX,
    (fullMatch, prefix: string, skillName: string) => {
      if (!localSkillByName.has(skillName)) {
        return fullMatch;
      }
      if (!referencedLocalSkillNames.has(skillName)) {
        referencedLocalSkillNames.add(skillName);
        orderedLocalSkillNames.push(skillName);
      }
      return prefix;
    },
  );

  if (orderedLocalSkillNames.length === 0) {
    return input.prompt;
  }

  const skillDocuments = await Promise.all(
    orderedLocalSkillNames.map(async (skillName) => {
      const skill = localSkillByName.get(skillName)!;
      const contents = await readProjectFile(input, skill.path);
      const parsed = parseLocalAgentSkillDocument({
        contents,
        defaultName: skill.name,
        path: skill.path,
      });
      if (!parsed.contents) {
        throw new Error(`Project skill "${skill.name}" is empty.`);
      }
      return {
        name: parsed.skill.name,
        path: parsed.skill.path,
        contents: parsed.contents,
      };
    }),
  );

  return buildLocalSkillContextBlock({
    skills: skillDocuments,
    userPrompt: normalizePromptAfterSkillRemoval(strippedPrompt),
  });
}

export async function expandProjectLocalAgentsPrompt(input: {
  readFileContents: (relativePath: string) => Promise<string>;
  cwd: string;
  prompt: string;
  inventory: ServerLocalAgentInventory;
}): Promise<string> {
  const expandedCommandPrompt = await expandLocalCommandPrompt(input);
  return expandLocalSkillPrompt({
    ...input,
    prompt: expandedCommandPrompt,
  });
}
