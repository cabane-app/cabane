import { ToonMaterial } from "@cabane/engine";
import { ShelfPlush } from "./shelf-plush";
import { ToyTrain } from "./toy-train";
import { blushBear, oatBear, storageGiraffe } from "./nursery-plush";

export function ThreeTierWallShelves() {
  return (
    <group name="etageres-murales-bedroom-three-photo">
      {[0, 0.36, 0.72].map((y, index) => (
        <group key={y} position={[0, y, index * 0.15]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.045, 0.58]} />
            <ToonMaterial color="#b78257" finish="oak-horizontal" />
          </mesh>
          <mesh position={[0.136, 0.037, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.022, 0.03, 0.563]} />
            <ToonMaterial color="#cc986a" finish="oak-horizontal" />
          </mesh>
        </group>
      ))}
      <group position={[0.031, 0.022, 0]} rotation-y={-Math.PI / 2}>
        <ToyTrain />
      </group>
      <ShelfPlush geometry={oatBear} position={[0.046, 0.382, -0.01]} facing={1.23} />
      <ShelfPlush geometry={blushBear} position={[0.047, 0.382, 0.15]} facing={1.07} />
      <ShelfPlush
        geometry={storageGiraffe}
        position={[0.015, 0.385, 0.302]}
        facing={1.35}
        scale={0.46}
      />
      <ShelfPlush geometry={blushBear} position={[0.041, 0.742, 0.44]} facing={1.19} scale={1.21} />
      <mesh position={[0.018, 0.771, 0.166]} castShadow receiveShadow>
        <cylinderGeometry args={[0.034, 0.055, 0.057, 16]} />
        <ToonMaterial finish="oak-horizontal" color="#815039" />
      </mesh>
      <mesh position={[0.018, 0.846, 0.166]} castShadow receiveShadow>
        <sphereGeometry args={[0.058, 12, 8]} />
        <ToonMaterial finish="ceramic" color="#f0ddbd" />
      </mesh>
    </group>
  );
}
