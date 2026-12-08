import React from "react";
import { useCurrentFrame } from "remotion";
import {
  C, R, useAt, Reveal, Label, Em, Mark, Chapters, Terms, NeuralNet, Callout, TexMorph, Tex, Bars, Plot, Axes, Fn,
  Tangent, Dot, PArrow, Series, CodeMorph, Flow, Matrix, Quiz, Takeaway, Split, Center, Camera, stepIndex,
  spread, lin, track, PlaneMap, act, type Pt,
} from "./ui";

// Content area: 1720×760 under a title (full 1720×960 without one). Sync every reveal to a spoken keyword with
// at("…"): the words and the picture arrive together. One idea per scene; the title states it. Things change
// in place (Morph, Camera, moving highlights) rather than cutting to a new picture.

export const Title: React.FC = () => {
  const at = useAt();
  return (
    <div style={{ position: "absolute", left: 20, top: 330, width: 1500 }}>
      <Reveal at={4}>
        <div style={{ fontSize: 124, fontWeight: 750, letterSpacing: -4, lineHeight: 1, color: C.ink }}>How a neural network learns</div>
      </Reveal>
      <Reveal at={at("In the next")} y={10}>
        <div style={{ fontSize: 48, fontWeight: 400, marginTop: 40, color: C.text, letterSpacing: -0.5 }}>
          <Mark at={at("guess")}>Guess</Mark>, <Mark at={at("measure the miss")}>measure the miss</Mark>, <Mark at={at("nudge")}>nudge</Mark>. Repeat.
        </div>
      </Reveal>
    </div>
  );
};

export const Map: React.FC = () => {
  const at = useAt();
  const cur = stepIndex(useCurrentFrame(), [at("First"), at("Then"), at("Finally")]);
  return (
    <Split cols={[1, 1]} gap={60}>
      <Chapters items={["Predict", "Measure the error", "Update the weights"]} current={Math.max(0, cur)} />
      <Flow
        w={760}
        h={620}
        dir="TB"
        nodeW={300}
        nodeH={96}
        gapY={70}
        size={34}
        maxScale={1}
        nodes={[
          { id: "p", label: "Predict", color: R.model },
          { id: "m", label: "Measure", color: R.loss },
          { id: "u", label: "Update", color: R.weight },
        ]}
        edges={[{ from: "p", to: "m" }, { from: "m", to: "u" }, { from: "u", to: "p", back: true, dash: true, label: "repeat" }]}
        active={["p", "m", "u"][Math.max(0, cur)]}
      />
    </Split>
  );
};

export const Terms_: React.FC = () => {
  const at = useAt();
  return (
    <div style={{ position: "absolute", left: 0, top: 110, width: 1600 }}>
      <Terms
        size={42}
        items={[
          { at: at("A weight"), term: "Weight  w", def: "a number the network can change", color: R.weight },
          { at: at("The loss"), term: "Loss  L", def: "how wrong a guess is", color: R.loss },
          { at: at("The gradient"), term: "Gradient  ∇L", def: "the uphill direction of the loss", color: R.grad },
          { at: at("learning rate"), term: "Learning rate  η", def: "how big a step we take", color: C.s5 },
        ]}
      />
    </div>
  );
};

export const Net: React.FC = () => {
  const at = useAt();
  const [fw0, fw1] = spread([at("flow forward"), at("to an output")], 20);
  return (
    <>
      <NeuralNet layers={[3, 5, 5, 2]} x={310} y={40} w={1100} h={640} forward={[fw0, fw1 + 10]} labels={["input", "hidden", "hidden", "output"]} hl={useCurrentFrame() >= at("like the one") ? [{ layer: 2, node: 1 }] : []} />
      <Callout x={310 + 719} y={40 + 186} lx={1330} ly={86} at={at("Every line")} width={380}>
        each line is one <Em color={R.weight}>weight</Em>
      </Callout>
    </>
  );
};

export const Loss: React.FC = () => {
  const at = useAt();
  const f = useCurrentFrame();
  return (
    <Split cols={[1, 1]} gap={80}>
      <Center>
        <TexMorph
          size={96}
          at={[0, at("subtract the prediction"), at("square it")]}
          steps={[String.raw`\sb{L} = \sc{y}`, String.raw`\sb{L} = \sc{y} - \sd{\hat y}`, String.raw`\sb{L} = (\sc{y} - \sd{\hat y})^2`]}
        />
        <Reveal at={at("the target")} y={8}>
          <div style={{ display: "flex", gap: 48, marginTop: 36, fontSize: 30 }}>
            <span><Em color={C.s3}>y</Em> target</span>
            <span style={{ opacity: lin(f, at("subtract the prediction"), at("subtract the prediction") + 12) }}><Em color={C.s4}>ŷ</Em> prediction</span>
          </div>
        </Reveal>
      </Center>
      <Reveal at={at("big misses")}>
        <Label style={{ marginBottom: 20 }}>Miss → squared loss</Label>
        <Bars horizontal={false} w={620} h={460} at={at("big misses")} data={[{ label: "miss 1", v: 1, color: R.loss }, { label: "miss 2", v: 4, color: R.loss }, { label: "miss 3", v: 9, color: R.loss }]} />
      </Reveal>
    </Split>
  );
};

// A layer as a motion of the plane: the weight matrix moves it (straight lines stay straight), then the activation
// bends it. Canvas mode (no title in index.tsx). One tracked matrix drives both the grid and the numbers in the Tex,
// and \t{}{} names each column so `ring` can draw around it when the narrator points at it.
export const Layer: React.FC = () => {
  const at = useAt();
  const f = useCurrentFrame();
  const m = track(f, [[0, [1, 0, 0, 1]], [at("stretches sideways"), [1.5, 0, 0, 1], 36], [at("shears"), [1.5, 1, 0, 1], 36]]);
  const bend = track(f, [[0, 0], [at("activation bends"), 1, 45]]);
  const n = (v: number) => v.toFixed(1);
  const land = at("two arrows land");
  return (
    <Split cols={[2, 1]} gap={20}>
      <PlaneMap m={m} fn={act.tanh} t={bend} range={4} w={1150} h={840} unit={150} p={lin(f, at("Watch the grid") - 20, at("Watch the grid"))} iColor={R.input} jColor={R.model} vectors={[{ v: [1, 1], color: R.weight, label: "x" }]} />
      <div>
        <Tex size={60} display={false} write={at("weight matrix")}
          ring={[{ term: "ci", at: land, color: R.input, out: at("activation bends") }, { term: "cj", at: land + 12, color: R.model, out: at("activation bends") }]}
          tex={String.raw`W = \begin{bmatrix} \t{ci}{\sc{${n(m[0])}}} & \t{cj}{\sd{${n(m[1])}}} \\ \t{ci}{\sc{${n(m[2])}}} & \t{cj}{\sd{${n(m[3])}}} \end{bmatrix}`} />
        <Tex size={60} display={false} write={at("activation bends")} style={{ marginTop: 50 }} tex={String.raw`\tanh(W\sa{x})`} />
      </div>
    </Split>
  );
};

const bowl = (x: number) => 0.9 * x * x + 0.6;
// One continuous take over two narration beats (descent + descent-2 in index.tsx): the walk starts in the first
// beat and finishes in the second without a cut. One tracked weight drives the dot, the tangent and the readout.
export const Descent: React.FC = () => {
  const at = useAt();
  const f = useCurrentFrame();
  const xs = [2.6, 1.75, 1.15, 0.72, 0.42, 0.2, 0.06];
  const s0 = at("step the other way"), s1 = at("where the loss is lowest");
  const frames = xs.map((_, i) => s0 + ((s1 - s0) * i) / (xs.length - 1));
  const w = track(f, xs.map((x, i) => [frames[i], x, 16] as [number, number, number]));
  const k = Math.max(0, stepIndex(f, frames));
  // the plot sits at (120, 60) in the area, 1080×600 over x ∈ [-3, 3], y ∈ [0, 8]: push in on the valley floor
  const px = (v: number) => 120 + ((v + 3) / 6) * 1080, py = (v: number) => 60 + 600 - (v / 8) * 600;
  return (
    <>
      <Camera w={1250} shots={[{ at: at("roll down"), x: px(0.6), y: py(1.6), s: 1.7 }]} dur={40}>
        <Plot x={[-3, 3]} y={[0, 8]} w={1080} h={600} left={120} top={60}>
          <Axes xLabel="weight w" yLabel="loss L" ticks={false} arrows p={lin(f, 0, 16)} />
          <Fn fn={bowl} color={R.loss} p={lin(f, at("the loss as a valley"), at("the loss as a valley") + 24)} label="L(w)" labelAt={2.85} ldx={-60} ldy={-34} />
          <Tangent fn={bowl} x0={w} len={1.4} o={lin(f, at("The slope"), at("The slope") + 10) * (1 - lin(f, s1, s1 + 16))} color={R.grad} label={k === 0 ? "slope > 0" : undefined} />
          {xs.slice(1).map((v, i) => <PArrow key={i} from={[xs[i], bowl(xs[i]) + 0.3]} to={[v, bowl(v) + 0.3]} color={C.accent} w={3} p={lin(f, frames[i + 1], frames[i + 1] + 16)} />)}
          <Dot at={[w, bowl(w)]} color={R.weight} r={15} o={lin(f, at("over one weight"), at("over one weight") + 10)} ring={f >= s1} />
        </Plot>
      </Camera>
      <div style={{ position: "absolute", left: 1300, top: 150, width: 420 }}>
        <Label style={{ marginBottom: 12, opacity: lin(f, at("update rule"), at("update rule") + 10) }}>Update rule</Label>
        <Tex size={50} display={false} write={at("update rule")} brace={{ term: "step", at: at("update rule") + 30, label: "the step" }}
          tex={String.raw`\sa{w} \leftarrow \sa{w} - \t{step}{\eta\,\err{\nabla L}}`} />
        <Reveal at={at("the weight and the loss")} style={{ marginTop: 110, fontSize: 44, lineHeight: 1.5, fontVariantNumeric: "tabular-nums" }}>
          <div><Mark kind="ring" at={at("Watch the weight")} color={R.weight} out={at("Step after step")}><Em color={R.weight}>w</Em> = {w.toFixed(2)}</Mark></div>
          <div><Em color={R.loss}>L</Em> = {bowl(w).toFixed(2)}</div>
        </Reveal>
      </div>
    </>
  );
};

export const CodeScene: React.FC = () => {
  const at = useAt();
  const v1 = `for x, y in batches:
    pred = model(x)`;
  const v2 = `${v1}
    loss = loss_fn(pred, y)`;
  const v3 = `${v2}
    loss.backward()`;
  const v4 = `${v3}
    optimizer.step()
    optimizer.zero_grad()`;
  return (
    <Center>
      <CodeMorph size={40} title="train.py" versions={[v1, v2, v3, v4]} at={[0, at("Compute the loss"), at("Backpropagate"), at("takes the step")]} />
    </Center>
  );
};

export const Loop: React.FC = () => {
  const at = useAt();
  const [a1, a2, a3, a4] = spread([at("Data goes into"), at("the loss compares"), at("the gradient flows back"), at("the update changes")], 12);
  return (
    <Flow
      dir="LR"
      nodeW={250}
      nodeH={124}
      gapX={110}
      size={34}
      nodes={[
        { id: "data", label: "Data", sub: "a batch (x, y)", color: R.input },
        { id: "model", label: "Model", sub: "weights w", color: R.model },
        { id: "loss", label: "Loss", sub: "L(pred, y)", color: R.loss },
        { id: "grad", label: "Gradient", sub: "∇L via backprop", color: R.grad },
        { id: "upd", label: "Update", sub: "w ← w − η∇L", color: R.weight },
      ]}
      edges={[
        { from: "data", to: "model", pulseAt: a1 },
        { from: "model", to: "loss", pulseAt: a2 },
        { from: "loss", to: "grad", pulseAt: a3 },
        { from: "grad", to: "upd", pulseAt: a3 + 14 },
        { from: "upd", to: "model", label: "next batch", pulseAt: a4, dash: true, back: true },
      ]}
      activeAt={[[a1, ["data", "model"]], [a2, ["model", "loss"]], [a3, ["loss", "grad", "upd"]], [a4, ["upd", "model"]]]}
    />
  );
};

const toks = ["the", "cat", "sat", "on", "the", "mat"];
const attn = [
  [1, 0, 0, 0, 0, 0],
  [0.3, 0.7, 0, 0, 0, 0],
  [0.1, 0.75, 0.15, 0, 0, 0],
  [0.05, 0.2, 0.55, 0.2, 0, 0],
  [0.25, 0.1, 0.1, 0.15, 0.4, 0],
  [0.05, 0.3, 0.2, 0.1, 0.1, 0.25],
];
export const Attention: React.FC = () => {
  const at = useAt();
  const f = useCurrentFrame();
  const row = f >= at("Each row") ? 2 : undefined;
  return (
    <Split cols={[3, 2]} gap={60}>
      <Center>
        <Matrix values={attn} heat color={C.s1} cell={88} rowLabels={toks} colLabels={toks} hlRow={row} hl={f >= at("mostly at cat") ? [[2, 1]] : []} at={at("attention weights")} sweep={0.6} decimals={2} title="Each row: where that word looks" />
      </Center>
      <div style={{ fontSize: 38, lineHeight: 1.4 }}>
        <Reveal at={at("Each row")}>
          The word <Em color={C.s1}>sat</Em> spreads its attention over earlier words. Each row sums to 1.
        </Reveal>
        <Reveal at={at("mostly at cat")} style={{ marginTop: 30 }}>
          Most of it goes to <Mark at={at("mostly at cat") + 6}>cat</Mark>, 0.75.
        </Reveal>
      </div>
    </Split>
  );
};

const RateCase: React.FC<{ xs: number[]; title: string; color: string; at: number }> = ({ xs, title, color, at }) => {
  const f = useCurrentFrame();
  const pts: Pt[] = xs.map((x) => [x, bowl(x)]);
  return (
    <div style={{ position: "relative", height: 640 }}>
      <Reveal at={at}><div style={{ fontSize: 36, fontWeight: 700, color, textAlign: "center" }}>{title}</div></Reveal>
      <Plot x={[-3, 3]} y={[0, 8]} w={460} h={500} left={40} top={50}>
        <Axes ticks={false} p={lin(f, at, at + 12)} />
        <Fn fn={bowl} color={C.line} w={4} p={lin(f, at, at + 16)} />
        <Series data={pts} color={color} smooth={false} dots w={3.5} p={lin(f, at + 6, at + 60)} />
      </Plot>
    </div>
  );
};
export const Rates: React.FC = () => {
  const at = useAt();
  return (
    <Split cols={[1, 1, 1]} gap={30} align="flex-start">
      <RateCase at={at("Too small")} title="Too small: crawls" color={C.s1} xs={[2.6, 2.4, 2.22, 2.05, 1.9, 1.76, 1.63]} />
      <RateCase at={at("Too large")} title="Too large: bounces" color={C.err} xs={[2.2, -2.5, 2.6, -2.7, 2.75]} />
      <RateCase at={at("sweet spot")} title="Just right: converges" color={C.ok} xs={[2.6, 1.3, 0.65, 0.3, 0.12, 0.04]} />
    </Split>
  );
};

export const QuizScene: React.FC = () => {
  const at = useAt();
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: "150px 0 40px 0" }}>
      <Split cols={[3, 2]} gap={60}>
        <Quiz q={<>The slope at <Em color={R.weight}>w</Em> is positive. Which way should w move?</>} options={["Up: increase w", "Down: decrease w", "It doesn't matter"]} answer={1} from={at("Quick check")} answerAt={at("The answer")} why="Step against the gradient: w ← w − η∇L" />
        <Plot x={[-3, 3]} y={[0, 8]} w={560} h={440} left={20} top={0}>
          <Axes ticks={false} xLabel="w" yLabel="L" />
          <Fn fn={bowl} color={R.loss} />
          <Tangent fn={bowl} x0={1.6} len={1.6} color={R.grad} label="+" />
          <PArrow from={[1.6, bowl(1.6) + 0.6]} to={[0.6, bowl(1.6) + 0.6]} o={lin(f, at("The answer"), at("The answer") + 10)} color={C.ok} />
        </Plot>
      </Split>
    </div>
  );
};

export const Outro: React.FC = () => {
  const at = useAt();
  return (
    <div style={{ position: "absolute", left: 0, top: 120, width: 1600 }}>
      <Reveal at={0}>
        <div style={{ fontSize: 46, fontWeight: 450, color: C.text, letterSpacing: -0.4 }}>
          <Mark at={at("predict")} color={R.model}>Predict</Mark>, <Mark at={at("measure the loss")} color={R.loss}>measure the loss</Mark>, <Mark at={at("step against the gradient")} color={R.grad}>step against the gradient</Mark>, <Mark at={at("repeat")} color={C.ok}>repeat</Mark>.
        </div>
      </Reveal>
      <Takeaway at={at("That loop")} style={{ marginTop: 90 }} size={68}>
        Run that loop millions of times, and the network <Mark at={at("is how networks learn")}>learns</Mark>.
      </Takeaway>
    </div>
  );
};
