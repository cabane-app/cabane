import { RoundedBox, ToonMaterial } from "@cabane/engine";
import { ShelfPlush } from "./shelf-plush";
import { blushBear, oatBear } from "./nursery-plush";
import { ToyTrain } from "./toy-train";

function StackingToy() {
  return (
    <group position={[0.055, 0.049, -0.013]}>
      {[0.075, 0.062, 0.049, 0.036].map((radius, index) => (
        <mesh
          key={radius}
          position={[0, 0.023 + index * 0.044, 0]}
          rotation-x={Math.PI / 2}
          castShadow
          receiveShadow
        >
          <torusGeometry args={[radius, 0.022, 8, 18]} />
          <ToonMaterial finish="oak" color={["#cc8172", "#dfac67", "#9eafa2", "#e9dbc7"][index]} />
        </mesh>
      ))}
      <mesh position={[0, 0.099, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.015, 0.02, 0.198, 12]} />
        <ToonMaterial finish="oak" color="#ae794b" />
      </mesh>
      <mesh position={[0, 0.198, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.029, 12, 8]} />
        <ToonMaterial finish="oak" color="#b58460" />
      </mesh>
    </group>
  );
}

export function ChildrenBedroomNarrowToyShelf() {
  return (
    <group name="etagere-jouets-etroite-photo" userData={{ walkCollider: true }}>
      <mesh position={[0, 0.537, 0.1325]} castShadow receiveShadow>
        <boxGeometry args={[0.424, 0.98, 0.025]} />
        <ToonMaterial color="#e1dacf" />
      </mesh>
      {[-0.2315, 0.2315].map((x) => (
        <RoundedBox
          key={x}
          position={[x, 0.5125, 0]}
          args={[0.042, 1.025, 0.28]}
          radius={0.005}
          smoothness={1}
          bevelSegments={1}
          castShadow
          receiveShadow
        >
          <ToonMaterial color="#f4eee6" />
        </RoundedBox>
      ))}
      {[0.025, 0.346, 0.67].map((y) => (
        <RoundedBox
          key={y}
          args={[0.424, 0.05, 0.278]}
          position={[0, y, 0]}
          radius={0.005}
          smoothness={1}
          bevelSegments={1}
          castShadow
          receiveShadow
        >
          <ToonMaterial color="#f3ede3" />
        </RoundedBox>
      ))}
      <RoundedBox
        args={[0.505, 0.04, 0.28]}
        position={[0, 1.045, 0]}
        radius={0.005}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="oak" color="#d0a479" />
      </RoundedBox>
      <StackingToy />
      <group position={[0, 0.371, -0.028]}>
        <ToyTrain />
      </group>
      <ShelfPlush
        geometry={blushBear}
        position={[-0.088, 0.694, -0.034]}
        facing={2.84}
        scale={1.29}
      />
      <ShelfPlush geometry={oatBear} position={[0.087, 0.694, -0.016]} facing={3.32} scale={1.05} />
    </group>
  );
}
