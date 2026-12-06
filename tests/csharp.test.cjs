'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const { CSharpDialogue, DialogueProject, StoryContent } = runInNewContext(
  ['csharp.js', 'project.js', 'story-content.js'].map(file => readFileSync(join(__dirname, '..', file), 'utf8')).join('\n')
    + '\n({ CSharpDialogue, DialogueProject, StoryContent });',
);

const inPartialClass = body => `namespace TestMod { partial class Chapter { ${body} } }`;
const helpers = inPartialClass(`
    void Npc(CampaignGameStarter starter, string id, string from, string to, string text,
        OnConsequenceDelegate consequence = null, OnConditionDelegate condition = null, bool runInPreview = false)
    {
        starter.AddDialogLine("cs_" + id, from, to, text, condition, PreviewSafe(consequence, runInPreview), 200);
    }
    void Reply(CampaignGameStarter starter, string id, string from, string to, string text,
        OnConditionDelegate condition = null, OnConsequenceDelegate consequence = null, bool runInPreview = false)
    {
        starter.AddPlayerLine("cs_" + id, from, to, text, condition, PreviewSafe(consequence, runInPreview), 200);
    }
`);
const scene = inPartialClass(`
    const string Options = "cs_options";
    void Register(CampaignGameStarter starter)
    {
        Npc(starter, "intro", "start", Options, "{=intro}Hello.", condition: IsReady);
        Reply(starter, "answer", Options, "close_window", "{=answer}Goodbye.", consequence: Finish, runInPreview: true);
    }
`);
const programs = CSharpDialogue.partialWorkspace([{ source: helpers }, { source: scene }]);
const settings = { parser: 4, filename: 'Helpers.cs', source: helpers };

test('guarded partial helpers import the call sites and preserve previous parser slots', () => {
  const graph = CSharpDialogue.importFile(scene, 'Scene.cs', programs);
  const [intro, answer] = graph.lines;
  assert.equal(graph.csharp.parser, 5);
  assert.equal(intro.key, 'cs_intro');
  assert.equal(intro.condition, 'IsReady');
  assert.equal(intro.destination, answer.source);
  assert.equal(answer.consequence, 'Finish');
  assert.equal(CSharpDialogue.registrations(graph.csharp).warnings.length, 0);
  assert.equal(CSharpDialogue.registrations(settings, programs).slots.length, 2);
  assert.throws(() => CSharpDialogue.importFile(helpers, 'Helpers.cs', programs), /No se encontraron registros/);
  assert.equal(DialogueProject.generate(graph, true), scene);
});

test('guarded lines can be edited, added, deleted and restored from JSON', () => {
  const graph = CSharpDialogue.importFile(scene, 'Scene.cs', programs);
  const [intro, answer] = graph.lines;
  answer.text = 'See you.';
  answer.destination = intro.source;
  graph.lines.push({ ...answer, id: 'added', key: 'cs_added', text: 'Another reply.', consequence: '' });
  const exported = DialogueProject.generate(DialogueProject.importProject(JSON.stringify(graph), programs), true);
  assert.match(exported, /Reply\(starter, "answer", Options, "start", "\{=answer\}See you\.", consequence: Finish, runInPreview: true\);/);
  assert.match(exported, /Reply\(starter: starter, id: "added", from: "cs_options", to: "start", text: "\{=answer\}Another reply\."/);

  graph.lines = graph.lines.filter(line => line !== answer);
  const deleted = DialogueProject.generate(graph, true);
  assert.doesNotMatch(deleted, /id: "answer"|, "answer",/);
  assert.match(deleted, /id: "added"/);
});

test('a CompanionStory topic links both entries to the editable shared label and opening', () => {
  const inCompanionStory = body => `namespace CompanionStory { partial class YsmayChapterOne { ${body} } }`;
  const topic = inCompanionStory(`
    void RegisterTopic(CampaignGameStarter starter, Topic topic, string id, string label, string opening,
        string choices, string prompt, bool activity = false)
    {
        RegisterInteractionPrompt(topic, prompt);
        string token = "cs_" + id + "_open";
        string offeredQuestion = "cs_" + id + "_offered_question";
        Reply(starter, id + "_ask", activity ? "cs_topics_activity" : "cs_topics_chat", token, label, () => TopicAvailable(topic));
        Npc(starter, id + "_start", "start", offeredQuestion, "{=question}Can we talk?",
            condition: () => _openingTopic == topic && IsTalkingToYsmay());
        Reply(starter, id + "_offered_ask", offeredQuestion, token, label);
        Reply(starter, id + "_offered_later", offeredQuestion, "close_window", "{=later}Later.");
        Npc(starter, id + "_manual", token, choices, opening);
    }
  `);
  const calls = inCompanionStory(`
    void Register(CampaignGameStarter starter)
    {
        RegisterTopic(starter, Topic.Walk, "walk", "{=walk}Shall we walk?", "{=open}I know a path.",
            "cs_walk_choices", "{=prompt}We go outside.", activity: true);
        Reply(starter, "walk_yes", "cs_walk_choices", "close_window", "{=yes}Lead the way.");
    }
  `);
  const workspace = CSharpDialogue.partialWorkspace([
    { source: helpers.replace('TestMod', 'CompanionStory').replace('class Chapter', 'class YsmayChapterOne') },
    { source: topic }, { source: calls },
  ]);
  const graph = CSharpDialogue.importFile(calls, 'Walk.cs', workspace);
  const [ask, start, offeredAsk, later, opening, reply] = graph.lines;
  assert.equal(graph.lines.length, 6);
  assert.equal(graph.states.find(state => state.id === ask.source).token, 'cs_topics_activity');
  assert.equal(start.destination, offeredAsk.source);
  assert.equal(offeredAsk.source, later.source);
  assert.equal(ask.destination, opening.source);
  assert.equal(offeredAsk.destination, opening.source);
  assert.equal(opening.destination, reply.source);
  assert.equal(DialogueProject.generate(graph, true), calls);

  const references = CSharpDialogue.localizationReferences(graph.csharp);
  assert.equal(references.get(ask.id).textRange.start, references.get(offeredAsk.id).textRange.start);
  StoryContent.updateText(graph.csharp, references.get(ask.id), 'A short walk?');
  assert.equal(StoryContent.currentText(graph.csharp, references.get(offeredAsk.id)).fallback, 'A short walk?');
  opening.destination = reply.destination;
  const edits = StoryContent.editsFor(graph.csharp, DialogueProject.csharpString);
  const exported = DialogueProject.generate(graph, true, edits);
  assert.match(exported, /"\{=walk\}A short walk\?", "\{=open\}I know a path\."\s*,\s*"close_window"/);
});
