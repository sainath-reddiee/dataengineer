// src/components/roadmaps/RoadmapStage.jsx
import SkillItem from './SkillItem';

// skills: optional filtered subset (status/search/resource-type filters on
// the roadmap page); defaults to the stage's full skill list. No tallies.
const RoadmapStage = ({ stage, index, skills, resourceTypes, isDone, onToggle }) => {
  const visible = skills || stage.skills;
  if (!visible.length) return null;
  return (
    <section aria-labelledby={`stage-${stage.id}`} className="mb-8 scroll-mt-28">
      <h2 id={`stage-${stage.id}`} className="mb-3 font-serif text-xl font-semibold text-ink">
        <span className="mr-2 font-mono text-ink-faint">{index + 1}.</span>
        {stage.title}
      </h2>
      <ol className="space-y-3">
        {visible.map((skill) => (
          <SkillItem key={skill.id} skill={skill} done={isDone(skill.id)} onToggle={onToggle} resourceTypes={resourceTypes} />
        ))}
      </ol>
    </section>
  );
};

export default RoadmapStage;
