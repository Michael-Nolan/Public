public class UnionFindTest {

  public static void main(String[] args) {
    UnionFind[] unionFindImpls = new UnionFind[] {new QuickFind(10), new QuickUnion(10)};

    for (UnionFind unionFind : unionFindImpls) {
      assert unionFind.count() == 10 : "Expected 10 components";

      unionFind.union(0, 9);
      assert unionFind.count() == 9 : "Expected 9 components";

      unionFind.union(0, 8);
      unionFind.union(0, 7);
      unionFind.union(1, 2);
      unionFind.union(1, 3);
      unionFind.union(1, 4);
      unionFind.union(1, 5);
      unionFind.union(1, 6);

      assert unionFind.isConnected(0, 9) : "Missing connection";
      assert unionFind.isConnected(7, 8) : "Missing connection";
      assert unionFind.isConnected(1, 6) : "Missing connection";
      assert unionFind.isConnected(2, 5) : "Missing connection";

      assert !unionFind.isConnected(0, 1) : "Unexpected connection";
      assert !unionFind.isConnected(6, 9) : "Unexpected connection";
    }
  }
}
