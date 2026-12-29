import { useState } from 'react';
import { FlaskConical, RotateCcw } from 'lucide-react';
import RobotBench from './RobotBench';
import { batchTime, domainGap, gate, nearestFrame, outputPerHour, retrieval } from '../services/labs';

const pct = (n: number) => Number((n * 100).toFixed(1)) + '%';
const mm = (n: number) => Number(n.toFixed(1)) + ' 毫秒';

function Slider({
  name,
  value,
  min,
  max,
  step = 1,
  unit,
  set,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  set: (n: number) => void;
}) {
  return (
    <label className="lab-slider">
      <span>
        {name}
        <strong>
          {value} {unit}
        </strong>
      </span>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
function Switch({ state, toggle, children }: { state: boolean; toggle: () => void; children: string }) {
  return (
    <button type="button" className="lab-switch" aria-pressed={state} onClick={toggle}>
      {children}
      <span>{state ? '开启' : '关闭'}</span>
    </button>
  );
}
function Row({
  name,
  value,
  ratio,
  accent = false,
}: {
  name: string;
  value: string;
  ratio: number;
  accent?: boolean;
}) {
  return (
    <div className="lab-row">
      <div>
        <span>{name}</span>
        <strong>{value}</strong>
      </div>
      <div className="lab-track">
        <span
          style={{
            width: Math.min(100, Math.max(0, ratio * 100)) + '%',
            backgroundColor: accent ? 'var(--accent)' : 'var(--link)',
          }}
        />
      </div>
    </div>
  );
}
function Result({ title, text }: { title: string; text: string }) {
  return (
    <div className="lab-result" aria-live="polite" aria-atomic="true">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
function Loop() {
  const [offset, set] = useState(26),
    [on, flip] = useState(false);
  const delta = on ? 0 : offset;
  return (
    <>
      <p>原定抓取点在虚线圆心。把杯子移开，再开启反馈。示例假设定位完全准确，允许中心误差 6 毫米。</p>
      <RobotBench offset={offset} feedback={on} />
      <Slider name="把杯子向右移" min={0} max={60} step={2} value={offset} unit="毫米" set={set} />
      <Switch state={on} toggle={() => flip(!on)}>
        执行前重新观察
      </Switch>
      <Result
        title={`中心误差 ${delta} 毫米 · ${delta <= 6 ? '位置达标' : '可能抓空'}`}
        text={
          on
            ? '目标跟随最新观测。现实中还需确认定位误差、夹持力与是否真的拿起。'
            : delta > 6
              ? '夹爪去的是旧位置。试着打开重新观察，比较同一偏移下的结果。'
              : '偏移尚在容差内。增大偏移，看看固定动作何时失效。'
        }
      />
    </>
  );
}
function VLA() {
  const [blueLeft, position] = useState(true),
    [color, select] = useState(true);
  const left = blueLeft === color;
  return (
    <>
      <p>
        桌上只有两个杯子。分别改动指令和场景，观察目标位置的变化。这里用明确规则展示“选目标”，没有调用真实模型。
      </p>
      <div className="two-cups">
        {[blueLeft, !blueLeft].map((blue, i) => (
          <div key={i} className={left === (i === 0) ? 'target' : ''}>
            <span className={blue ? 'cup blue' : 'cup red'} />
            <span>
              {i === 0 ? '左侧' : '右侧'} · {blue ? '蓝杯' : '红杯'}
            </span>
          </div>
        ))}
      </div>
      <div className="lab-buttons">
        <button onClick={() => select(!color)}>改为取{color ? '红' : '蓝'}杯</button>
        <button onClick={() => position(!blueLeft)}>交换杯子位置</button>
      </div>
      <Result
        title={`指令“取${color ? '蓝' : '红'}杯” → 目标在${left ? '左' : '右'}侧`}
        text="如果改指令时目标没变，先查语言条件。如果交换后还去旧位置，先查场景感知与目标绑定。实际抓取还要生成本体可执行的动作。"
      />
    </>
  );
}
function Collect() {
  const [time, set] = useState(1000);
  const cam = nearestFrame(time, 30),
    state = nearestFrame(time, 100);
  return (
    <>
      <p>两路传感器从 0 开始编号，时钟已对齐。拖到同一事件时刻，比较最近的相机帧与关节记录。</p>
      <Slider name="事件时刻" min={0} max={2000} step={5} value={time} unit="毫秒" set={set} />
      <Row name="相机 · 30 Hz" value={`帧 ${cam.index} · ${mm(cam.at)}`} ratio={cam.at / 2000} />
      <Row
        name="关节 · 100 Hz"
        value={`记录 ${state.index} · ${mm(state.at)}`}
        ratio={state.at / 2000}
        accent
      />
      <Result
        title={`最近记录相差 ${mm(Math.abs(cam.at - state.at))}`}
        text={`若直接拿关节记录 ${cam.index} 对齐相机帧 ${cam.index}，取到的是 ${mm(cam.index * 10)} 的状态。匹配时间戳前还要校准各自的时钟。`}
      />
    </>
  );
}
function Lake() {
  const [n, set] = useState(1);
  const [hits, extra] = [
    [20, 1],
    [40, 10],
    [62, 28],
    [76, 64],
  ][n];
  const stats = retrieval(hits, extra, 80);
  return (
    <>
      <p>人工确认有 80 次抓空。把搜索范围从严格放宽，观察这组样本里漏报和误报的变化。</p>
      <Slider
        name="召回范围"
        min={0}
        max={3}
        value={n}
        unit={['· 严格', '· 较严', '· 较宽', '· 宽松'][n]}
        set={set}
      />
      <Row
        name="查准率"
        ratio={stats.precision}
        value={`${hits} / ${stats.returned} · ${pct(stats.precision)}`}
      />
      <Row name="召回率" ratio={stats.recall} value={`${hits} / 80 · ${pct(stats.recall)}`} accent />
      <Result
        title={`少找了 ${stats.missed} 段，误报 ${extra} 段`}
        text={`人工要复核 ${stats.returned} 段。如果漏掉一次失败代价很高，可以先提高召回，再对候选做二次筛选。`}
      />
    </>
  );
}
function Train() {
  const [cached, cache] = useState(false),
    [fast, boost] = useState(false);
  const r = batchTime(60, 40, cached, fast);
  return (
    <>
      <p>
        基线每批读取 60 毫秒、计算 40 毫秒。假设两段串行，缓存让读取耗时降至三分之一，计算加速让计算耗时减半。
      </p>
      <div className="lab-buttons">
        <Switch state={cached} toggle={() => cache(!cached)}>
          开启数据缓存
        </Switch>
        <Switch state={fast} toggle={() => boost(!fast)}>
          加速计算
        </Switch>
      </div>
      <Row name="读取等待" value={mm(r.reading)} ratio={r.reading / 100} />
      <Row name="计算" value={mm(r.computing)} ratio={r.computing / 100} accent />
      <Result
        title={`每批 ${mm(r.elapsed)} · 吞吐为原来 ${Number(r.speedup.toFixed(2))} 倍`}
        text={`每批节省 ${100 - r.elapsed} 毫秒。先分别切换一种改动，比较哪一段贡献更大。真实作业若并行读取和计算，不能直接相加。`}
      />
    </>
  );
}
function Sim() {
  const [light, shine] = useState(false),
    [slip, change] = useState(false);
  const result = domainGap(light, slip);
  return (
    <>
      <p>四组预设的数据各有 100 次抓取。一次只改一个条件，比较接触前未对准与接触后滑落分别增加多少。</p>
      <div className="lab-buttons">
        <Switch state={light} toggle={() => shine(!light)}>
          强反光
        </Switch>
        <Switch state={slip} toggle={() => change(!slip)}>
          低摩擦
        </Switch>
      </div>
      <Row name="正确对准" value={result.aligned + ' / 100'} ratio={result.aligned / 100} />
      <Row name="最终成功" value={result.success + ' / 100'} ratio={result.success / 100} accent />
      <Result
        title={`未对准 ${100 - result.aligned} 次，接触后滑落 ${result.slips} 次`}
        text={`成功率比基线低 ${96 - result.success} 个百分点。只看失败总数会混淆感知和接触问题，实际项目需要分组测量。`}
      />
    </>
  );
}
function Deploy() {
  const [ok, set] = useState(8);
  const r = gate(ok);
  return (
    <>
      <p>
        早班成功 99/100，晚班只有 10 次。验收要求两个班次各自至少 90%。调整晚班成功数，观察平均值与验收结论。
      </p>
      <Slider name="晚班成功次数" value={ok} min={0} max={10} unit="/ 10" set={set} />
      <Row name="总体成功率" value={pct(r.overall)} ratio={r.overall} />
      <Row name="晚班成功率" value={pct(r.night)} ratio={r.night} accent />
      <Result
        title={r.pass ? '两班均达到本项要求' : '晚班未达标，暂不扩展'}
        text={
          r.pass
            ? '这只说明两个班次的成功率达标。数据权限、异常处理与恢复能力仍要分项核验。'
            : '早班样本占多数，会掩盖晚班的表现。晚班要至少完成 9 次才能过线。'
        }
      />
    </>
  );
}
function Value() {
  const [seconds, set] = useState(45),
    [rate, setRate] = useState(95);
  const value = outputPerHour(seconds, rate),
    delta = value - 90;
  return (
    <>
      <p>
        基线每小时完成 90
        件。调整新版的周期与成功概率，比较每小时的预期合格件数。仅计算一小时内能完成的整次尝试。
      </p>
      <Slider name="每次用时" value={seconds} min={24} max={60} unit="秒" set={set} />
      <Slider name="成功概率" value={rate} min={60} max={100} unit="%" set={setRate} />
      <Row name="原方案" ratio={90 / 150} value="90 件" />
      <Row name="新方案预期" ratio={value / 150} value={Number(value.toFixed(2)) + ' 件'} accent />
      <Result
        title={`每小时预计${delta < 0 ? '少' : delta > 0 ? '多' : '增减'} ${Number(Math.abs(delta).toFixed(2))} 件`}
        text={`可尝试 ${Math.floor(3600 / seconds)} 次，乘以 ${rate}% 得到预期产出。实际验收还要计入停机、重试、人工干预和成本。`}
      />
    </>
  );
}
const widgets: Record<string, [string, () => JSX.Element]> = {
  loop: ['移动杯子，看夹爪跟不跟得上', Loop],
  vla: ['只改一句指令', VLA],
  collect: ['同一时刻是第几帧？', Collect],
  lake: ['要少误报，还是少漏报？', Lake],
  train: ['给两处瓶颈分别提速', Train],
  sim: ['分开看反光和摩擦', Sim],
  deploy: ['总分过线就能推广吗？', Deploy],
  value: ['成功率和每小时产量', Value],
};
export default function Experiment({ unit }: { unit: string }) {
  const [round, refresh] = useState(0);
  const [title, Widget] = widgets[unit];
  return (
    <section id="experiment" className="panel experiment scroll-mt-20" aria-label="互动实验">
      <div className="section-head">
        <p className="eyebrow inline-flex items-center gap-2">
          <FlaskConical size={18} />
          互动实验 · 教学示例
        </p>
        <button
          className="text-sm text-primary-light inline-flex gap-2 items-center min-h-10"
          onClick={() => refresh((r) => r + 1)}
        >
          <RotateCcw size={15} />
          重置
        </button>
      </div>
      <h2 className="section-title">{title}</h2>
      <Widget key={round} />
    </section>
  );
}
